package com.github.wsustudygroupapp.repository;

import com.github.wsustudygroupapp.model.Message;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Database operations for the Message entity.
 * Spring generates all SQL automatically from method names — no queries needed.
 */
@Repository
public interface MessageRepository extends JpaRepository<Message, Long> {

    /** Returns all messages for a study group sorted oldest to newest. Used to load chat history. */
    List<Message> findByStudyGroupIdOrderBySentAtAsc(Long studyGroupId);

    /** Counts all messages sent by a specific student. Used by GamificationService for badge eligibility. */
    int countBySenderId(Long senderId);

    /** Returns all DMs in a room sorted oldest to newest. Used to load DM history. */
    List<Message> findByDmRoomIdOrderBySentAtAsc(String dmRoomId);

    /** Every photo and file shared in a group, newest first. Backs the group Files view. */
    @Query("SELECT m FROM Message m WHERE m.studyGroup.id = :groupId " +
           "AND (m.fileUrl IS NOT NULL OR m.imageUrl IS NOT NULL) ORDER BY m.sentAt DESC, m.id DESC")
    List<Message> findSharedFiles(@Param("groupId") Long groupId);

    /**
     * Counts group messages sent after a moment, ignoring the reader's own messages.
     * Messages with no sender (system / AI) still count.
     */
    @Query("SELECT COUNT(m) FROM Message m WHERE m.studyGroup.id = :groupId AND m.sentAt > :since " +
           "AND (m.sender IS NULL OR m.sender.id <> :readerId)")
    long countUnread(@Param("groupId") Long groupId,
                     @Param("since") LocalDateTime since,
                     @Param("readerId") Long readerId);
}
