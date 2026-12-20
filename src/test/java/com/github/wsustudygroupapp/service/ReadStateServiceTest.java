package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.model.GroupReadState;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.GroupReadStateRepository;
import com.github.wsustudygroupapp.repository.MessageRepository;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class ReadStateServiceTest {

    @Mock private GroupReadStateRepository readStateRepository;
    @Mock private MessageRepository messageRepository;
    @Mock private StudyGroupRepository studyGroupRepository;
    @Mock private ProfileRepository profileRepository;

    @InjectMocks private ReadStateService readStateService;

    private static final String EMAIL = "student@westfield.ma.edu";
    private Profile me;
    private StudyGroup groupA;
    private StudyGroup groupB;

    @BeforeEach
    void setup() {
        me = new Profile();
        me.setId(1L);

        groupA = new StudyGroup();
        groupA.setId(10L);
        groupA.setMembers(List.of(me));

        groupB = new StudyGroup();
        groupB.setId(20L);
        groupB.setMembers(List.of(me));

        when(profileRepository.findByUserEmail(EMAIL)).thenReturn(Optional.of(me));
    }

    @Test
    void getUnreadCounts_usesLastReadTimeWhenPresent() {
        LocalDateTime readAt = LocalDateTime.now().minusHours(2);
        GroupReadState state = new GroupReadState(1L, me, groupA, readAt);

        when(studyGroupRepository.findByMembersId(1L)).thenReturn(List.of(groupA));
        when(readStateRepository.findByProfileId(1L)).thenReturn(List.of(state));
        when(messageRepository.countUnread(10L, readAt, 1L)).thenReturn(3L);

        assertEquals(Map.of(10L, 3L), readStateService.getUnreadCounts(EMAIL));
    }

    @Test
    void getUnreadCounts_fallsBackToLookbackWindowWithoutRecord() {
        when(studyGroupRepository.findByMembersId(1L)).thenReturn(List.of(groupB));
        when(readStateRepository.findByProfileId(1L)).thenReturn(List.of());
        ArgumentCaptor<LocalDateTime> since = ArgumentCaptor.forClass(LocalDateTime.class);
        when(messageRepository.countUnread(eq(20L), since.capture(), eq(1L))).thenReturn(5L);

        assertEquals(Map.of(20L, 5L), readStateService.getUnreadCounts(EMAIL));
        LocalDateTime expected = LocalDateTime.now().minusDays(ReadStateService.DEFAULT_LOOKBACK_DAYS);
        assertTrue(Math.abs(java.time.Duration.between(expected, since.getValue()).toSeconds()) < 5);
    }

    @Test
    void markRead_createsRecordForMember() {
        when(studyGroupRepository.findById(10L)).thenReturn(Optional.of(groupA));
        when(readStateRepository.findByProfileIdAndStudyGroupId(1L, 10L)).thenReturn(Optional.empty());

        readStateService.markRead(10L, EMAIL);

        ArgumentCaptor<GroupReadState> saved = ArgumentCaptor.forClass(GroupReadState.class);
        verify(readStateRepository).save(saved.capture());
        assertSame(me, saved.getValue().getProfile());
        assertSame(groupA, saved.getValue().getStudyGroup());
        assertNotNull(saved.getValue().getLastReadAt());
    }

    @Test
    void markRead_updatesExistingRecord() {
        LocalDateTime old = LocalDateTime.now().minusDays(1);
        GroupReadState state = new GroupReadState(5L, me, groupA, old);
        when(studyGroupRepository.findById(10L)).thenReturn(Optional.of(groupA));
        when(readStateRepository.findByProfileIdAndStudyGroupId(1L, 10L)).thenReturn(Optional.of(state));

        readStateService.markRead(10L, EMAIL);

        verify(readStateRepository).save(state);
        assertTrue(state.getLastReadAt().isAfter(old));
    }

    @Test
    void markRead_rejectsNonMembers() {
        Profile someoneElse = new Profile();
        someoneElse.setId(99L);
        groupA.setMembers(List.of(someoneElse));
        when(studyGroupRepository.findById(10L)).thenReturn(Optional.of(groupA));

        assertThrows(ResponseStatusException.class, () -> readStateService.markRead(10L, EMAIL));
        verify(readStateRepository, never()).save(any());
    }
}
