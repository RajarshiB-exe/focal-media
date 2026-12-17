package com.focalmedia.config;

import com.focalmedia.repository.MemberRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.UUID;

public class ActiveMemberSessionFilter extends OncePerRequestFilter {
    private final MemberRepository members;
    public ActiveMemberSessionFilter(MemberRepository members) { this.members = members; }
    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        var session = request.getSession(false);
        Object id = session == null ? null : session.getAttribute("memberId");
        if (id instanceof UUID memberId && members.findById(memberId).filter(m -> "ACTIVE".equals(m.status)).isEmpty()) {
            session.invalidate();
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json");
            response.getWriter().write("{\"error\":\"Your account is not active\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}
