package com.github.wsustudygroupapp.util;

import com.github.wsustudygroupapp.model.Profile;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class MentionParserTest {

    private Profile jamie;
    private Profile sam;
    private Profile samantha;
    private List<Profile> members;

    private static Profile profile(long id, String name) {
        Profile p = new Profile();
        p.setId(id);
        p.setName(name);
        return p;
    }

    @BeforeEach
    void setUp() {
        jamie = profile(1L, "Jamie Chen");
        sam = profile(2L, "Sam");
        samantha = profile(3L, "Samantha Lee");
        members = List.of(jamie, sam, samantha);
    }

    @Test
    void findsSingleMention() {
        assertEquals(Set.of(jamie), MentionParser.findMentioned("hey @Jamie Chen you there?", members));
    }

    @Test
    void findsMultipleMentionsInOrder() {
        Set<Profile> found = MentionParser.findMentioned("@Samantha Lee and @Jamie Chen, notes?", members);
        assertEquals(List.of(samantha, jamie), List.copyOf(found));
    }

    @Test
    void everyoneMentionsAllMembers() {
        assertEquals(Set.copyOf(members), MentionParser.findMentioned("@everyone exam moved", members));
    }

    @Test
    void longerNameWinsOverPrefix() {
        assertEquals(Set.of(samantha), MentionParser.findMentioned("thanks @Samantha Lee!", members));
    }

    @Test
    void shortNameStillMatchesOnItsOwn() {
        assertEquals(Set.of(sam), MentionParser.findMentioned("@Sam, can you share?", members));
    }

    @Test
    void requiresWordBoundaryAfterName() {
        assertTrue(MentionParser.findMentioned("@Samwise says hi", members).isEmpty());
        assertTrue(MentionParser.findMentioned("@everyones", members).isEmpty());
    }

    @Test
    void matchingIgnoresCase() {
        assertEquals(Set.of(jamie), MentionParser.findMentioned("@jamie chen look", members));
        assertEquals(Set.copyOf(members), MentionParser.findMentioned("@EVERYONE", members));
    }

    @Test
    void ignoresNamesOfNonMembers() {
        assertTrue(MentionParser.findMentioned("@Taylor Swift is not here", members).isEmpty());
    }

    @Test
    void ignoresEmailAddresses() {
        assertTrue(MentionParser.findMentioned("mail jamie@Sam.edu", members).isEmpty());
    }

    @Test
    void repeatedMentionsCountOnce() {
        assertEquals(1, MentionParser.findMentioned("@Sam @sam @SAM", members).size());
    }

    @Test
    void handlesEmptyAndNullInput() {
        assertTrue(MentionParser.findMentioned(null, members).isEmpty());
        assertTrue(MentionParser.findMentioned("no mentions", members).isEmpty());
        assertTrue(MentionParser.findMentioned("@Sam", null).isEmpty());
        assertTrue(MentionParser.findMentioned("@", members).isEmpty());
    }
}
