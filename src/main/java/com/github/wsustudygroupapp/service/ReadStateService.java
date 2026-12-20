package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.exception.ResourceNotFoundException;
import com.github.wsustudygroupapp.model.GroupReadState;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.GroupReadStateRepository;
import com.github.wsustudygroupapp.repository.MessageRepository;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Tracks which group chat messages each student has seen.
 *
 * A student with no read record for a group (e.g. groups joined before this
 * feature existed) only sees the last {@link #DEFAULT_LOOKBACK_DAYS} days as unread,
 * so old history doesn't show up as hundreds of unread messages.
 */
@Slf4j
@Service
public class ReadStateService {

    static final int DEFAULT_LOOKBACK_DAYS = 7;

    private final GroupReadStateRepository readStateRepository;
    private final MessageRepository messageRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final ProfileRepository profileRepository;

    public ReadStateService(GroupReadStateRepository readStateRepository,
                            MessageRepository messageRepository,
                            StudyGroupRepository studyGroupRepository,
                            ProfileRepository profileRepository) {
        this.readStateRepository = readStateRepository;
        this.messageRepository = messageRepository;
        this.studyGroupRepository = studyGroupRepository;
        this.profileRepository = profileRepository;
    }

    /** Unread message count for every group the student belongs to, keyed by group id. */
    public Map<Long, Long> getUnreadCounts(String email) {
        Profile me = currentProfile(email);
        List<StudyGroup> groups = studyGroupRepository.findByMembersId(me.getId());
        Map<Long, LocalDateTime> lastRead = readStateRepository.findByProfileId(me.getId()).stream()
                .collect(Collectors.toMap(s -> s.getStudyGroup().getId(), GroupReadState::getLastReadAt, (a, b) -> a));
        LocalDateTime fallback = LocalDateTime.now().minusDays(DEFAULT_LOOKBACK_DAYS);

        Map<Long, Long> counts = new LinkedHashMap<>();
        for (StudyGroup g : groups) {
            LocalDateTime since = lastRead.getOrDefault(g.getId(), fallback);
            counts.put(g.getId(), messageRepository.countUnread(g.getId(), since, me.getId()));
        }
        return counts;
    }

    /** Marks everything in the group as read for this student. Members only. */
    public void markRead(Long groupId, String email) {
        Profile me = currentProfile(email);
        StudyGroup group = studyGroupRepository.findById(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Study group not found: " + groupId));
        boolean member = group.getMembers() != null
                && group.getMembers().stream().anyMatch(p -> p.getId().equals(me.getId()));
        if (!member) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not a member of this group");
        }

        GroupReadState state = readStateRepository.findByProfileIdAndStudyGroupId(me.getId(), groupId)
                .orElseGet(() -> {
                    GroupReadState s = new GroupReadState();
                    s.setProfile(me);
                    s.setStudyGroup(group);
                    return s;
                });
        state.setLastReadAt(LocalDateTime.now());
        readStateRepository.save(state);
    }

    private Profile currentProfile(String email) {
        return profileRepository.findByUserEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Profile not found for: " + email));
    }
}
