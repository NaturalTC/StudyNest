package com.github.wsustudygroupapp.repository;

import com.github.wsustudygroupapp.dto.CommentRow;
import com.github.wsustudygroupapp.model.PostComment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface PostCommentRepository extends JpaRepository<PostComment, Long> {

    String ROW = "select new com.github.wsustudygroupapp.dto.CommentRow("
            + "c.id, c.post.id, a.id, a.name, a.major, a.year, a.profilePicURL, c.content, c.createdAt) "
            + "from PostComment c join c.author a ";

    /** All comments on a post, oldest first. */
    @Query(ROW + "where c.post.id = :postId order by c.id asc")
    List<CommentRow> findRowsByPostId(@Param("postId") Long postId);

    /**
     * The latest {@code perPost} comments of each given post, in one query. Callers sort them
     * oldest first per post. Uses the (post_id, id) index for the correlated count.
     */
    @Query(ROW + "where c.post.id in :postIds and "
            + "(select count(c2) from PostComment c2 where c2.post.id = c.post.id and c2.id > c.id) < :perPost "
            + "order by c.post.id, c.id asc")
    List<CommentRow> findRecentRowsByPostIds(@Param("postIds") Collection<Long> postIds,
                                             @Param("perPost") long perPost);

    /** [postId, count] for each given post that has comments. */
    @Query("select c.post.id, count(c) from PostComment c where c.post.id in :postIds group by c.post.id")
    List<Object[]> countByPostIds(@Param("postIds") Collection<Long> postIds);

    /** [commentAuthorId, postAuthorId] for one comment, used to authorize deletion. */
    @Query("select c.author.id, p.author.id from PostComment c join c.post p where c.id = :id")
    List<Object[]> findOwnerIds(@Param("id") Long id);

}
