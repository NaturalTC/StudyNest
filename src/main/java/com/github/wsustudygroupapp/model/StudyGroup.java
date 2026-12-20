package com.github.wsustudygroupapp.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

/**
 * Represents a study group created by a student for a specific course.
 * Any student enrolled in the same course can join the group.
 * Each group has its own real-time chat powered by WebSockets.
 */
@Entity
@Table(name = "study_group_table")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class StudyGroup {

    /** Auto-generated primary key. */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Display name of the group (e.g. "CAIS 0236 Study Crew"). */
    @Column(nullable = false)
    private String name;

    /** The course this study group is for. */
    @ManyToOne
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    /** The student who created the group. Automatically added as the first member. */
    @ManyToOne
    @JoinColumn(name = "created_by", nullable = false)
    private Profile createdBy;

    /** All students currently in this study group. */
    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
        name = "study_group_members",
        joinColumns = @JoinColumn(name = "group_id"),
        inverseJoinColumns = @JoinColumn(name = "profile_id")
    )
    private List<Profile> members;

    /** Optional cover image URL stored in S3. Null means show the default gradient. */
    @Column
    private String groupPicURL;

    /** BCrypt-hashed password required to join this group. Null means the group is open to anyone. Never sent to clients. */
    @JsonIgnore
    @Column
    private String password;

    /** All chat messages sent in this group, ordered by time. */
    @JsonIgnore
    @OneToMany(mappedBy = "studyGroup", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Message> messages;

    /** All scheduled meeting sessions for this group. Deleted when the group is deleted. */
    @JsonIgnore
    @OneToMany(mappedBy = "studyGroup", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<MeetingSession> sessions;

    /**
     * Tells the frontend whether joining needs a password, without exposing the hash.
     * Field access is used for JPA (@Id is on a field), so this getter is not persisted.
     */
    @JsonProperty("hasPassword")
    public boolean hasPassword() {
        return password != null && !password.isBlank();
    }
}
