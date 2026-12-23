package com.github.wsustudygroupapp.repository;

import com.github.wsustudygroupapp.dto.PostRow;
import com.github.wsustudygroupapp.model.Post;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Feed posts. Reads return flat {@link PostRow} projections so loading a page never pulls
 * in profiles, users or group member lists.
 */
@Repository
public interface PostRepository extends JpaRepository<Post, Long> {

    String ROW = "select new com.github.wsustudygroupapp.dto.PostRow("
            + "p.id, a.id, a.name, a.major, a.year, a.profilePicURL, p.content, g.id, g.name, p.createdAt) "
            + "from Post p join p.author a left join p.studyGroup g ";

    /**
     * Posts the student can see, newest first: campus-wide, in one of their groups, or their own.
     * groupIds must not be empty (pass a sentinel such as -1). Only ids below {@code before} are returned.
     */
    @Query(ROW + "where (g.id is null or g.id in :groupIds or a.id = :profileId) and p.id < :before order by p.id desc")
    List<PostRow> findFeed(@Param("profileId") Long profileId,
                           @Param("groupIds") Collection<Long> groupIds,
                           @Param("before") Long before,
                           Pageable pageable);

    /** Posts in one group, newest first, ids below {@code before}. */
    @Query(ROW + "where g.id = :groupId and p.id < :before order by p.id desc")
    List<PostRow> findByGroup(@Param("groupId") Long groupId,
                              @Param("before") Long before,
                              Pageable pageable);

    @Query(ROW + "where p.id = :id")
    Optional<PostRow> findRowById(@Param("id") Long id);
}
