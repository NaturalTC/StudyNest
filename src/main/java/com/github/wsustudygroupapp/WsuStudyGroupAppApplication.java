package com.github.wsustudygroupapp;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class WsuStudyGroupAppApplication {

    public static void main(String[] args) {
        SpringApplication.run(WsuStudyGroupAppApplication.class, args);
    }

}
