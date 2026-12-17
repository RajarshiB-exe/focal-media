package com.focalmedia.controller;

import com.focalmedia.domain.*;
import com.focalmedia.repository.*;
import com.focalmedia.service.*;
import com.focalmedia.storage.*;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import javax.imageio.*;
import javax.imageio.stream.ImageInputStream;
import java.awt.image.BufferedImage;
import java.io.*;
import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class CommunityController {
    private final MemberRepository members;
    private final ChatRepository chats;
    private final SnapRepository snaps;
    private final ScoreRepository scores;
    private final GroupStreakService streaks;
    private final ChatRateLimiter limiter;
    private final JdbcTemplate jdbc;
    private final SimpMessagingTemplate bus;
    private final SnapObjectStorageRegistry storage;
    private final SnapMetadataService snapMetadata;
    private final SnapDeletionService snapDeletion;
    private final int expirationDays;

    public CommunityController(MemberRepository members, ChatRepository chats, SnapRepository snaps, ScoreRepository scores,
                               GroupStreakService streaks, ChatRateLimiter limiter, JdbcTemplate jdbc, SimpMessagingTemplate bus,
                               SnapObjectStorageRegistry storage, SnapMetadataService snapMetadata, SnapDeletionService snapDeletion,
                               @Value("${app.snap-expiration-days:0}") int expirationDays) {
        this.members=members;this.chats=chats;this.snaps=snaps;this.scores=scores;this.streaks=streaks;this.limiter=limiter;
        this.jdbc=jdbc;this.bus=bus;this.storage=storage;this.snapMetadata=snapMetadata;this.snapDeletion=snapDeletion;this.expirationDays=Math.max(0,expirationDays);
    }

    record MessageInput(@NotBlank @Size(max=1200) String body) {}
    record ProfileUpdate(@NotBlank @Size(min=2,max=80) String displayName, @Size(max=500) String bio) {}
    record SnapView(UUID id,UUID memberId,String username,String displayName,String avatar,String imageUrl,String caption,LocalDate groupDay,Instant createdAt) {}
    record ChatView(UUID id,UUID senderId,String username,String displayName,String avatar,String body,Instant createdAt) {}

    @GetMapping("/dashboard") public Map<String,Object> dashboard(HttpSession session) {
        UUID viewer=(UUID)session.getAttribute("memberId");Member me=members.findById(viewer).orElseThrow();LocalDate day=streaks.today();
        List<SnapView> today=snaps.findTop60ByGroupDayAndStatusOrderByCreatedAtDesc(day,"ACTIVE").stream().map(this::snapView).toList();
        List<ChatView> latest=chats.findAllByOrderByCreatedAtDesc(PageRequest.of(0,6)).stream().map(this::chatView).toList();
        List<Map<String,Object>> recentGames=scores.findTop20ByMemberIdOrderByCreatedAtDesc(viewer).stream().limit(5).map(g->Map.<String,Object>of("game",g.game,"points",g.points,"metric",g.metric,"createdAt",g.createdAt)).toList();
        return Map.of("user",profile(me),"members",members.findAllByStatusOrderByCreatedAtAsc("ACTIVE").stream().map(AuthController::profileDto).toList(),"activeMembers",members.countByStatus("ACTIVE"),"todaySnapCount",today.size(),"streak",streaks.status(viewer),"recentSnaps",today.stream().limit(6).toList(),"latestMessages",latest,"recentGames",recentGames);
    }
    @GetMapping("/profiles/me") public Map<String,Object> myProfile(HttpSession session){return profile(members.findById((UUID)session.getAttribute("memberId")).orElseThrow());}
    @GetMapping("/profiles/{username}") public Map<String,Object> profileByUsername(@PathVariable String username){return profile(members.findByUsernameIgnoreCase(username).filter(m->m.status.equals("ACTIVE")).orElseThrow(()->new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND)));}
    @PutMapping("/profiles/me") public Map<String,Object> editProfile(@Valid @RequestBody ProfileUpdate input,HttpSession session){var member=members.findById((UUID)session.getAttribute("memberId")).orElseThrow();member.displayName=input.displayName().strip();member.bio=input.bio()==null?null:input.bio().strip();members.save(member);return profile(member);}
    private Map<String,Object> profile(Member member){long points=scores.sumPoints(member.id);long games=scores.countByMemberId(member.id);var recent=scores.findTop20ByMemberIdOrderByCreatedAtDesc(member.id).stream().limit(5).map(g->Map.<String,Object>of("game",g.game,"points",g.points,"metric",g.metric,"createdAt",g.createdAt)).toList();var streak=streaks.status(member.id);return Map.ofEntries(Map.entry("id",member.id),Map.entry("username",member.username),Map.entry("displayName",member.displayName),Map.entry("avatar",Objects.toString(member.avatarKey,"")),Map.entry("bio",Objects.toString(member.bio,"")),Map.entry("joinedAt",member.createdAt),Map.entry("gamesPlayed",games),Map.entry("points",points),Map.entry("groupStreak",streak.get("currentStreak")),Map.entry("longestGroupStreak",streak.get("longestStreak")),Map.entry("recentGames",recent));}

    @GetMapping("/chat/messages") public Map<String,Object> history(@RequestParam(defaultValue="0")int page,@RequestParam(defaultValue="40")int size){var pageable=PageRequest.of(Math.max(0,page),Math.min(100,Math.max(1,size)),Sort.by(Sort.Direction.DESC,"createdAt"));var result=chats.findAllByOrderByCreatedAtDesc(pageable);return Map.of("items",result.stream().map(this::chatView).toList(),"page",pageable.getPageNumber(),"size",pageable.getPageSize(),"hasMore",result.size()==pageable.getPageSize());}
    @PostMapping("/chat/messages") public ResponseEntity<?> sendMessage(@Valid @RequestBody MessageInput input,HttpSession session){UUID id=(UUID)session.getAttribute("memberId");if(!limiter.allow(id))return ResponseEntity.status(429).body(Map.of("error","You’re sending messages too quickly"));var saved=chats.save(new ChatMessage(id,input.body().strip()));var dto=chatView(saved);bus.convertAndSend("/topic/group-chat",dto);return ResponseEntity.status(201).body(dto);}
    private ChatView chatView(ChatMessage message){var member=members.findById(message.senderId).orElse(null);return new ChatView(message.id,message.senderId,member==null?"member":member.username,member==null?"Member":member.displayName,member==null?"":Objects.toString(member.avatarKey,""),message.body,message.createdAt);}

    @GetMapping("/snaps") public Map<String,Object> snapFeed(@RequestParam(defaultValue="0")int page,@RequestParam(defaultValue="30")int size){var pageable=PageRequest.of(Math.max(0,page),Math.min(60,Math.max(1,size)));var day=streaks.today();var list=snaps.findAllByGroupDayAndStatusOrderByCreatedAtDesc(day,"ACTIVE",pageable);return Map.of("items",list.stream().map(this::snapView).toList(),"day",day,"page",pageable.getPageNumber(),"hasMore",list.size()==pageable.getPageSize());}

    @PostMapping(value="/snaps/upload",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadSnap(@RequestParam("image")MultipartFile image,@RequestParam(value="caption",required=false)String caption,HttpSession session) throws IOException {
        if(image.isEmpty()||image.getSize()>10L*1024*1024)return ResponseEntity.badRequest().body(Map.of("error","Choose an image smaller than 10 MB"));
        String type=Objects.toString(image.getContentType(),"").toLowerCase(Locale.ROOT);
        if(!List.of("image/jpeg","image/png").contains(type))return ResponseEntity.badRequest().body(Map.of("error","Use a JPEG or PNG image"));
        BufferedImage decoded;
        try(ImageInputStream input=ImageIO.createImageInputStream(image.getInputStream())){var readers=ImageIO.getImageReaders(input);if(!readers.hasNext())return ResponseEntity.badRequest().body(Map.of("error","The selected file is not a supported image"));ImageReader reader=readers.next();try{reader.setInput(input,true,true);int w=reader.getWidth(0),h=reader.getHeight(0);if(w<1||h<1||w>9000||h>9000||(long)w*h>36_000_000)return ResponseEntity.badRequest().body(Map.of("error","Image dimensions are too large"));decoded=reader.read(0);}finally{reader.dispose();}}
        catch(javax.imageio.IIOException e){return ResponseEntity.badRequest().body(Map.of("error","The selected file is not a supported image"));}
        BufferedImage rgb=new BufferedImage(decoded.getWidth(),decoded.getHeight(),BufferedImage.TYPE_INT_RGB);var graphics=rgb.createGraphics();graphics.setColor(java.awt.Color.WHITE);graphics.fillRect(0,0,rgb.getWidth(),rgb.getHeight());graphics.drawImage(decoded,0,0,null);graphics.dispose();
        ByteArrayOutputStream output=new ByteArrayOutputStream();if(!ImageIO.write(rgb,"jpg",output))return ResponseEntity.badRequest().body(Map.of("error","Could not process this image"));byte[] bytes=output.toByteArray();
        String key=UUID.randomUUID()+".jpg";SnapObjectStorage provider=storage.active();provider.put(key,bytes,"image/jpeg");
        Snap snap=new Snap();snap.memberId=(UUID)session.getAttribute("memberId");snap.groupDay=streaks.today();snap.objectKey=key;snap.storageProvider=provider.provider();snap.contentType="image/jpeg";snap.byteSize=bytes.length;snap.width=rgb.getWidth();snap.height=rgb.getHeight();snap.expiresAt=expirationDays==0?null:Instant.now().plus(Duration.ofDays(expirationDays));snap.caption=caption==null?null:caption.substring(0,Math.min(240,caption.length()));
        try{snap=snapMetadata.saveAndRecord(snap);}catch(RuntimeException e){try{provider.delete(key);}catch(StorageException cleanup){e.addSuppressed(cleanup);}throw e;}
        return ResponseEntity.status(HttpStatus.CREATED).body(snapView(snap));
    }

    @GetMapping("/snaps/media/{key}") public ResponseEntity<Resource> media(@PathVariable String key,HttpSession session){
        if(!key.matches("[a-fA-F0-9-]{36}\\.jpg"))return ResponseEntity.notFound().build();
        UUID viewer=(UUID)session.getAttribute("memberId");if(viewer==null||members.findById(viewer).filter(m->"ACTIVE".equals(m.status)).isEmpty())return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        Snap snap=snaps.findByObjectKeyAndStatus(key,"ACTIVE").orElse(null);if(snap==null)return ResponseEntity.notFound().build();
        InputStream stream=storage.byProvider(snap.storageProvider).get(snap.objectKey);
        var response=ResponseEntity.ok().contentType(MediaType.parseMediaType(snap.contentType)).header(HttpHeaders.CACHE_CONTROL,"private, no-store").header("X-Content-Type-Options","nosniff");if(snap.byteSize>0)response.contentLength(snap.byteSize);return response.body(new InputStreamResource(stream));
    }
    @DeleteMapping("/snaps/{id}") public ResponseEntity<?> deleteSnap(@PathVariable UUID id,HttpSession session){snapDeletion.delete(id,(UUID)session.getAttribute("memberId"));return ResponseEntity.noContent().build();}
    private SnapView snapView(Snap snap){Member member=members.findById(snap.memberId).orElse(null);return new SnapView(snap.id,snap.memberId,member==null?"member":member.username,member==null?"Member":member.displayName,member==null?"":Objects.toString(member.avatarKey,""),"/api/v1/snaps/media/"+snap.objectKey,snap.caption,snap.groupDay,snap.createdAt);}
    @GetMapping("/streak") public Map<String,Object> streak(HttpSession session){return streaks.status((UUID)session.getAttribute("memberId"));}
}
