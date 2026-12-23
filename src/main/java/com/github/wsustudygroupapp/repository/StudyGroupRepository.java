package com.github.wsustudygroupapp.repository;

import com.github.wsustudygroupapp.model.StudyGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Database operations for the StudyGroup entity.
 * Spring generates most SQL from method names.
 */
@Repository
public interface StudyGroupRepository extends JpaRepository<StudyGroup, Long> {

    /** Returns all study groups tied to a specific course. Used to display groups a student can join. */
    List<StudyGroup> findByCourseId(Long courseId);

    /** Returns all study groups a student is a member of. Used to display "My Groups". */
    List<StudyGroup> findByMembersId(Long profileId);

    /** Returns all study groups created by a specific student. */
    List<StudyGroup> findByCreatedById(Long profileId);

    /** IDs of the groups a student belongs to, without loading the groups or their members. */
    @Query("select g.id from StudyGroup g join g.members m where m.id = :profileId")
    List<Long> findIdsByMemberId(@Param("profileId") Long profileId);

    /** Just the group's name, without loading its members. */
    @Query("select g.name from StudyGroup g where g.id = :id")
    java.util.Optional<String> findNameById(@Param("id") Long id);

    /** True if the student is a member of the group. */
    boolean existsByIdAndMembersId(Long groupId, Long profileId);
}
