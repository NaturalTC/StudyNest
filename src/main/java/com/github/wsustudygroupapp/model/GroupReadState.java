package com.github.wsustudygroupapp.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.LocalDateTime;

/**
 * Remembers when a student last opened a group chat, so the app can show
 * how many messages arrived since. One row per (student, group).
 * Rows are removed by the database when the profile or group is deleted.
 */
@Entity
@Table(
    name = "group_read_state",
    uniqueConstraints = @UniqueConstraint(columnNames = {"profile_id", "group_id"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class GroupReadState {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "profile_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Profile profile;

    @ManyToOne(optional = false)
    @JoinColumn(name = "group_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private StudyGroup studyGroup;

    /** Messages sent after this moment count as unread. */
    @Column(nullable = false)
    private LocalDateTime lastReadAt;
}
