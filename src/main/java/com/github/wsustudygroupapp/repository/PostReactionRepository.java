package com.github.wsustudygroupapp.repository;

import com.github.wsustudygroupapp.model.PostReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface PostReactionRepository extends JpaRepository<PostReaction, Long> {

    Optional<PostReaction> findByPostIdAndProfileId(Long postId, Long profileId);

    /** [postId, ReactionType, count] for each given post and reaction type present. */
    @Query("select r.post.id, r.type, count(r) from PostReaction r where r.post.id in :postIds group by r.post.id, r.type")
    List<Object[]> countByPostIds(@Param("postIds") Collection<Long> postIds);

    /** [postId, ReactionType] for this student's reactions on the given posts. */
    @Query("select r.post.id, r.type from PostReaction r where r.profile.id = :profileId and r.post.id in :postIds")
    List<Object[]> findTypesByProfile(@Param("profileId") Long profileId,
                                      @Param("postIds") Collection<Long> postIds);
}
