package com.focalmedia;

import com.focalmedia.domain.Member;
import com.focalmedia.repository.MemberRepository;
import com.focalmedia.repository.SnapRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.UUID;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles("test")
class SnapStorageIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired MemberRepository members;
    @Autowired SnapRepository snaps;

    @Test void csrfBootstrapIsAvailableForAnAnonymousUploadPage() throws Exception {
        mvc.perform(get("/api/v1/auth/csrf"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
    }

    @Test void uploadPrivateRetrievalAuthorizationAndDeletion() throws Exception {
        Member owner=member("owner"), another=member("another"), suspended=member("suspended");suspended.status="SUSPENDED";members.save(suspended);
        MockHttpSession ownerSession=session(owner), anotherSession=session(another), suspendedSession=session(suspended);
        BufferedImage image=new BufferedImage(4,3,BufferedImage.TYPE_INT_RGB);ByteArrayOutputStream bytes=new ByteArrayOutputStream();ImageIO.write(image,"png",bytes);
        MockMultipartFile upload=new MockMultipartFile("image","snap.png","image/png",bytes.toByteArray());
        String body=mvc.perform(multipart("/api/v1/snaps/upload").file(upload).param("caption","Test photo").session(ownerSession).with(SecurityMockMvcRequestPostProcessors.user(owner.email)).with(csrf()))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.caption").value("Test photo")).andExpect(jsonPath("$.imageUrl").exists()).andReturn().getResponse().getContentAsString();
        String key=body.substring(body.indexOf("/api/v1/snaps/media/")+"/api/v1/snaps/media/".length(),body.indexOf("\"",body.indexOf("/api/v1/snaps/media/")));
        var saved=snaps.findByObjectKeyAndStatus(key,"ACTIVE").orElseThrow();org.junit.jupiter.api.Assertions.assertEquals("LOCAL",saved.storageProvider);org.junit.jupiter.api.Assertions.assertEquals(4,saved.width);org.junit.jupiter.api.Assertions.assertEquals(3,saved.height);
        mvc.perform(get("/api/v1/snaps/media/"+key).session(ownerSession).with(SecurityMockMvcRequestPostProcessors.user(owner.email))).andExpect(status().isOk()).andExpect(content().contentType("image/jpeg"));
        mvc.perform(get("/api/v1/snaps/media/"+key)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/snaps/media/"+key).session(suspendedSession).with(SecurityMockMvcRequestPostProcessors.user(suspended.email))).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/v1/snaps/"+saved.id).session(anotherSession).with(SecurityMockMvcRequestPostProcessors.user(another.email)).with(csrf())).andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/snaps/"+saved.id).session(ownerSession).with(SecurityMockMvcRequestPostProcessors.user(owner.email)).with(csrf())).andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertTrue(snaps.findById(saved.id).isEmpty());
        mvc.perform(get("/api/v1/snaps/media/"+key).session(ownerSession).with(SecurityMockMvcRequestPostProcessors.user(owner.email))).andExpect(status().isNotFound());
        com.focalmedia.domain.Snap failedDelete=new com.focalmedia.domain.Snap();failedDelete.memberId=owner.id;failedDelete.groupDay=java.time.LocalDate.now(java.time.ZoneOffset.UTC);failedDelete.objectKey=UUID.randomUUID()+".jpg";failedDelete.storageProvider="UNCONFIGURED";failedDelete.contentType="image/jpeg";failedDelete.byteSize=1;failedDelete.width=1;failedDelete.height=1;failedDelete=snaps.save(failedDelete);
        mvc.perform(delete("/api/v1/snaps/"+failedDelete.id).session(ownerSession).with(SecurityMockMvcRequestPostProcessors.user(owner.email)).with(csrf())).andExpect(status().isServiceUnavailable());
        org.junit.jupiter.api.Assertions.assertEquals("PENDING_DELETE",snaps.findById(failedDelete.id).orElseThrow().status);
    }
    private Member member(String prefix){Member m=new Member();String suffix=UUID.randomUUID().toString().substring(0,8);m.email=prefix+suffix+"@example.test";m.username=prefix+suffix;m.displayName=prefix;m.passwordHash="unused";m.status="ACTIVE";m.emailVerified=true;return members.save(m);}
    private MockHttpSession session(Member m){MockHttpSession s=new MockHttpSession();s.setAttribute("memberId",m.id);return s;}
}
