package com.github.wsustudygroupapp.util;

import com.github.wsustudygroupapp.model.Profile;

import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Finds "@Name" mentions of group members in a chat message.
 * Names match case-insensitively, longest first (so "@Samantha Lee" isn't read as "@Sam"),
 * and must end at a word boundary. "@everyone" mentions every member.
 * An "@" glued to a word (like an email address) isn't a mention.
 */
public final class MentionParser {

    public static final String EVERYONE = "everyone";

    private MentionParser() {}

    /** Returns the members mentioned in {@code content}, each at most once, in order of first mention. */
    public static Set<Profile> findMentioned(String content, Collection<Profile> members) {
        Set<Profile> mentioned = new LinkedHashSet<>();
        if (content == null || content.indexOf('@') < 0 || members == null || members.isEmpty()) {
            return mentioned;
        }

        List<Profile> byLongestName = members.stream()
                .filter(m -> m.getName() != null && !m.getName().isBlank())
                .sorted(Comparator.comparingInt((Profile m) -> m.getName().strip().length()).reversed())
                .toList();

        int i = content.indexOf('@');
        while (i >= 0) {
            int start = i + 1;
            int next = start;
            if (i == 0 || !Character.isLetterOrDigit(content.charAt(i - 1))) {
                if (matchesAt(content, start, EVERYONE)) {
                    mentioned.addAll(members);
                    next = start + EVERYONE.length();
                } else {
                    for (Profile member : byLongestName) {
                        String name = member.getName().strip();
                        if (matchesAt(content, start, name)) {
                            mentioned.add(member);
                            next = start + name.length();
                            break;
                        }
                    }
                }
            }
            i = content.indexOf('@', next);
        }
        return mentioned;
    }

    // True if `word` appears at `pos` (ignoring case) and isn't followed by more of a word
    private static boolean matchesAt(String content, int pos, String word) {
        if (!content.regionMatches(true, pos, word, 0, word.length())) return false;
        int end = pos + word.length();
        return end >= content.length() || !Character.isLetterOrDigit(content.charAt(end));
    }
}
