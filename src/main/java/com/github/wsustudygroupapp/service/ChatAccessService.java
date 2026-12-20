package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Single place that answers "may this student see or post to this chat?".
 * Used by the REST history endpoints, the AI endpoint and the WebSocket interceptor.
 */
@Service
public class ChatAccessService {

    /** DM rooms are named dm-{lowerProfileId}-{higherProfileId}. */
    private static final Pattern DM_ROOM = Pattern.compile("^dm-(\\d+)-(\\d+)$");

    private final ProfileRepository profileRepository;
    private final StudyGroupRepository studyGroupRepository;

    public ChatAccessService(ProfileRepository profileRepository, StudyGroupRepository studyGroupRepository) {
        this.profileRepository = profileRepository;
        this.studyGroupRepository = studyGroupRepository;
    }

    public Optional<Profile> profileFor(String email) {
        return email == null ? Optional.empty() : profileRepository.findByUserEmail(email);
    }

    public boolean isGroupMember(String email, Long groupId) {
        if (groupId == null) return false;
        return profileFor(email)
                .flatMap(me -> studyGroupRepository.findById(groupId)
                        .map(g -> g.getMembers() != null
                                && g.getMembers().stream().anyMatch(m -> m.getId().equals(me.getId()))))
                .orElse(false);
    }

    public boolean isDmParticipant(String email, String dmRoomId) {
        if (dmRoomId == null) return false;
        Matcher m = DM_ROOM.matcher(dmRoomId);
        if (!m.matches()) return false;
        long a = Long.parseLong(m.group(1));
        long b = Long.parseLong(m.group(2));
        return profileFor(email).map(me -> me.getId() == a || me.getId() == b).orElse(false);
    }

    public boolean isOwnProfile(String email, Long profileId) {
        return profileId != null && profileFor(email).map(me -> me.getId().equals(profileId)).orElse(false);
    }

    public void requireGroupMember(String email, Long groupId) {
        if (!isGroupMember(email, groupId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not a member of this group");
        }
    }

    public void requireDmParticipant(String email, String dmRoomId) {
        if (!isDmParticipant(email, dmRoomId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not part of this conversation");
        }
    }

    /**
     * Checks a STOMP destination. Anything not listed here is refused.
     * Topics are what clients subscribe to; /app destinations are what they send to.
     */
    public boolean canUseDestination(String email, String destination) {
        if (destination == null) return false;
        String[] p = destination.split("/");
        // "/topic/chat/4" -> ["", "topic", "chat", "4"]
        try {
            if (p.length == 4 && p[1].equals("topic") && p[2].equals("chat")) return isGroupMember(email, Long.parseLong(p[3]));
            if (p.length == 4 && p[1].equals("app") && p[2].equals("chat")) return isGroupMember(email, Long.parseLong(p[3]));
            if (p.length == 4 && p[1].equals("topic") && p[2].equals("dm")) return isDmParticipant(email, p[3]);
            if (p.length == 4 && p[1].equals("app") && p[2].equals("dm")) return isDmParticipant(email, p[3]);
            if (p.length == 5 && p[1].equals("app") && p[2].equals("dm") && (p[3].equals("enter") || p[3].equals("leave"))) {
                return isDmParticipant(email, p[4]);
            }
            if (p.length == 4 && p[1].equals("topic") && p[2].equals("notifications")) return isOwnProfile(email, Long.parseLong(p[3]));
        } catch (NumberFormatException e) {
            return false;
        }
        return false;
    }
}
