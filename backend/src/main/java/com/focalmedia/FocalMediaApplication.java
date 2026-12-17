package com.focalmedia;
import org.springframework.boot.SpringApplication;import org.springframework.boot.autoconfigure.SpringBootApplication;
@SpringBootApplication(exclude={org.springframework.boot.autoconfigure.session.SessionAutoConfiguration.class,org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration.class}) @org.springframework.scheduling.annotation.EnableScheduling public class FocalMediaApplication { public static void main(String[] args){SpringApplication.run(FocalMediaApplication.class,args);} }
