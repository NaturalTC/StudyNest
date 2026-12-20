package com.github.wsustudygroupapp.model;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class StudyGroupTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void hasPassword_falseWhenNoPassword() {
        StudyGroup group = new StudyGroup();
        assertFalse(group.hasPassword());
        group.setPassword("  ");
        assertFalse(group.hasPassword());
    }

    @Test
    void json_exposesFlagButNeverTheHash() throws Exception {
        StudyGroup group = new StudyGroup();
        group.setName("Private group");
        group.setPassword("$2a$10$somebcrypthash");

        JsonNode json = mapper.readTree(mapper.writeValueAsString(group));

        assertTrue(json.get("hasPassword").asBoolean());
        assertFalse(json.has("password"));
    }
}
