package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
public class ChatAccessServiceTest {

    @Mock private ProfileRepository profileRepository;
    @Mock private StudyGroupRepository studyGroupRepository;
    @InjectMocks private ChatAccessService access;

    private static final String ME = "me@westfield.ma.edu";

    @BeforeEach
    void setup() {
        Profile me = new Profile(); me.setId(6L);
        Profile other = new Profile(); other.setId(8L);
        StudyGroup mine = new StudyGroup(); mine.setId(4L); mine.setMembers(List.of(me, other));
        StudyGroup notMine = new StudyGroup(); notMine.setId(5L); notMine.setMembers(List.of(other));
        when(profileRepository.findByUserEmail(ME)).thenReturn(Optional.of(me));
        when(studyGroupRepository.findById(4L)).thenReturn(Optional.of(mine));
        when(studyGroupRepository.findById(5L)).thenReturn(Optional.of(notMine));
    }

    @Test
    void groupChat_membersOnly() {
        assertTrue(access.canUseDestination(ME, "/topic/chat/4"));
        assertTrue(access.canUseDestination(ME, "/app/chat/4"));
        assertFalse(access.canUseDestination(ME, "/topic/chat/5"));
        assertFalse(access.canUseDestination(ME, "/app/chat/5"));
        assertFalse(access.canUseDestination(ME, "/topic/chat/999"));
    }

    @Test
    void dm_participantsOnly() {
        assertTrue(access.canUseDestination(ME, "/topic/dm/dm-6-8"));
        assertTrue(access.canUseDestination(ME, "/app/dm/dm-2-6"));
        assertTrue(access.canUseDestination(ME, "/app/dm/enter/dm-6-8"));
        assertTrue(access.canUseDestination(ME, "/app/dm/leave/dm-6-8"));
        assertFalse(access.canUseDestination(ME, "/topic/dm/dm-7-8"));
        assertFalse(access.canUseDestination(ME, "/topic/dm/dm-16-8"));  // no partial match on "6"
        assertFalse(access.canUseDestination(ME, "/topic/dm/not-a-room"));
    }

    @Test
    void notifications_ownOnly() {
        assertTrue(access.canUseDestination(ME, "/topic/notifications/6"));
        assertFalse(access.canUseDestination(ME, "/topic/notifications/8"));
    }

    @Test
    void unknownOrMalformedDestinationsAreRefused() {
        assertFalse(access.canUseDestination(ME, "/topic/chat"));
        assertFalse(access.canUseDestination(ME, "/topic/chat/abc"));
        assertFalse(access.canUseDestination(ME, "/topic/everything"));
        assertFalse(access.canUseDestination(ME, null));
        assertFalse(access.canUseDestination("stranger@westfield.ma.edu", "/topic/chat/4"));
    }
}
