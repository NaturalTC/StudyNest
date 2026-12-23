package com.github.wsustudygroupapp.repository;

import com.github.wsustudygroupapp.dto.CommentRow;
import com.github.wsustudygroupapp.dto.PostRow;
import com.github.wsustudygroupapp.model.Course;
import com.github.wsustudygroupapp.model.Post;
import com.github.wsustudygroupapp.model.PostComment;
import com.github.wsustudygroupapp.model.PostReaction;
import com.github.wsustudygroupapp.model.PostReaction.ReactionType;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.model.User;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

// Runs the feed queries against H2 so the JPQL (visibility, cursor, batching, cascades) is checked for real.
@SpringBootTest
@Transactional
class FeedRepositoryTest {

    @Autowired private EntityManager em;
    @Autowired private PostRepository postRepository;
    @Autowired private PostCommentRepository commentRepository;
    @Autowired private PostReactionRepository reactionRepository;
    @Autowired private StudyGroupRepository studyGroupRepository;

    private Profile me;
    private Profile other;
    private StudyGroup myGroup;
    private StudyGroup otherGroup;

    @BeforeEach
    void setup() {
        me = profile("me");
        other = profile("other");

        Course course = new Course();
        course.setDepartmentCode("FEED");
        course.setCourseCode("FEED 0101");
        course.setCourseName("Feed Testing");
        em.persist(course);

        myGroup = group("Mine", course, other, me);
        otherGroup = group("Theirs", course, other);
    }

    private Profile profile(String key) {
        User u = new User();
        u.setEmail("feedtest-" + key + "@westfield.ma.edu");
        u.setPassword("x");
        em.persist(u);
        Profile p = new Profile();
        p.setName("Feed " + key);
        p.setUser(u);
        em.persist(p);
        return p;
    }

    private StudyGroup group(String name, Course course, Profile creator, Profile... extraMembers) {
        StudyGroup g = new StudyGroup();
        g.setName(name);
        g.setCourse(course);
        g.setCreatedBy(creator);
        List<Profile> members = new ArrayList<>(List.of(creator));
        members.addAll(List.of(extraMembers));
        g.setMembers(members);
        em.persist(g);
        return g;
    }

    private Post post(Profile author, StudyGroup group, String content) {
        Post p = new Post();
        p.setAuthor(author);
        p.setStudyGroup(group);
        p.setContent(content);
        em.persist(p);
        return p;
    }

    private PostComment comment(Post post, Profile author, String content) {
        PostComment c = new PostComment();
        c.setPost(post);
        c.setAuthor(author);
        c.setContent(content);
        em.persist(c);
        return c;
    }

    private void react(Post post, Profile who, ReactionType type) {
        PostReaction r = new PostReaction();
        r.setPost(post);
        r.setProfile(who);
        r.setType(type);
        em.persist(r);
    }

    private List<PostRow> feed(Long before, int size) {
        List<Long> groups = studyGroupRepository.findIdsByMemberId(me.getId());
        return postRepository.findFeed(me.getId(), groups.isEmpty() ? List.of(-1L) : groups,
                before, PageRequest.of(0, size));
    }

    @Test
    void membershipQueries() {
        assertEquals(List.of(myGroup.getId()), studyGroupRepository.findIdsByMemberId(me.getId()));
        assertTrue(studyGroupRepository.existsByIdAndMembersId(myGroup.getId(), me.getId()));
        assertFalse(studyGroupRepository.existsByIdAndMembersId(otherGroup.getId(), me.getId()));
        assertEquals("Theirs", studyGroupRepository.findNameById(otherGroup.getId()).orElseThrow());
    }

    @Test
    void feedShowsCampusMyGroupsAndOwnPostsNewestFirst() {
        Post campus = post(other, null, "campus");
        Post inMyGroup = post(other, myGroup, "my group");
        Post hidden = post(other, otherGroup, "hidden");
        Post ownInOtherGroup = post(me, otherGroup, "mine, group I left");
        Post ownCampus = post(me, null, "mine");
        em.flush();

        List<PostRow> rows = feed(Long.MAX_VALUE, 50);

        List<Long> ids = rows.stream().map(PostRow::id).toList();
        assertEquals(List.of(ownCampus.getId(), ownInOtherGroup.getId(), inMyGroup.getId(), campus.getId()), ids);
        assertFalse(ids.contains(hidden.getId()));

        PostRow groupRow = rows.stream().filter(r -> r.id().equals(inMyGroup.getId())).findFirst().orElseThrow();
        assertEquals(myGroup.getId(), groupRow.groupId());
        assertEquals("Mine", groupRow.groupName());
        assertEquals("Feed other", groupRow.authorName());
        assertNotNull(groupRow.createdAt());
        PostRow campusRow = rows.get(rows.size() - 1);
        assertNull(campusRow.groupId());
        assertNull(campusRow.groupName());
    }

    @Test
    void feedWithNoGroupsStillShowsCampusAndOwn() {
        StudyGroup lonely = myGroup;
        lonely.getMembers().removeIf(p -> p.getId().equals(me.getId()));
        Post campus = post(other, null, "campus");
        post(other, lonely, "now hidden");
        em.flush();

        assertEquals(List.of(campus.getId()), feed(Long.MAX_VALUE, 50).stream().map(PostRow::id).toList());
    }

    @Test
    void cursorAndLimit() {
        Post a = post(other, null, "a");
        Post b = post(other, null, "b");
        Post c = post(other, null, "c");
        em.flush();

        assertEquals(List.of(c.getId(), b.getId()), feed(Long.MAX_VALUE, 2).stream().map(PostRow::id).toList());
        assertEquals(List.of(a.getId()), feed(b.getId(), 2).stream().map(PostRow::id).toList());
    }

    @Test
    void groupPostsOnlyReturnThatGroup() {
        post(other, null, "campus");
        Post g = post(other, myGroup, "group");
        em.flush();

        assertEquals(List.of(g.getId()),
                postRepository.findByGroup(myGroup.getId(), Long.MAX_VALUE, PageRequest.of(0, 10))
                        .stream().map(PostRow::id).toList());
    }

    @Test
    void batchedCountsAndRecentComments() {
        Post p1 = post(other, null, "p1");
        Post p2 = post(other, null, "p2");
        react(p1, me, ReactionType.LIKE);
        react(p1, other, ReactionType.LIKE);
        react(p2, me, ReactionType.HELPFUL);
        PostComment c1 = comment(p1, me, "1");
        PostComment c2 = comment(p1, other, "2");
        PostComment c3 = comment(p1, me, "3");
        PostComment c4 = comment(p2, other, "only");
        em.flush();
        List<Long> ids = List.of(p1.getId(), p2.getId());

        Map<String, Long> counts = reactionRepository.countByPostIds(ids).stream()
                .collect(Collectors.toMap(r -> r[0] + ":" + r[1], r -> ((Number) r[2]).longValue()));
        assertEquals(Map.of(p1.getId() + ":LIKE", 2L, p2.getId() + ":HELPFUL", 1L), counts);

        Map<Long, Object> mine = reactionRepository.findTypesByProfile(me.getId(), ids).stream()
                .collect(Collectors.toMap(r -> (Long) r[0], r -> r[1]));
        assertEquals(Map.of(p1.getId(), ReactionType.LIKE, p2.getId(), ReactionType.HELPFUL), mine);

        Map<Long, Long> commentCounts = commentRepository.countByPostIds(ids).stream()
                .collect(Collectors.toMap(r -> (Long) r[0], r -> ((Number) r[1]).longValue()));
        assertEquals(Map.of(p1.getId(), 3L, p2.getId(), 1L), commentCounts);

        List<Long> recent = commentRepository.findRecentRowsByPostIds(ids, 2).stream().map(CommentRow::id).toList();
        assertEquals(3, recent.size());
        assertTrue(recent.containsAll(List.of(c2.getId(), c3.getId(), c4.getId())));
        assertFalse(recent.contains(c1.getId()));

        assertEquals(List.of(c1.getId(), c2.getId(), c3.getId()),
                commentRepository.findRowsByPostId(p1.getId()).stream().map(CommentRow::id).toList());
        assertTrue(reactionRepository.findByPostIdAndProfileId(p1.getId(), me.getId()).isPresent());

        Object[] owners = commentRepository.findOwnerIds(c2.getId()).get(0);
        assertEquals(other.getId(), owners[0]);
        assertEquals(other.getId(), owners[1]);
    }

    @Test
    void deletingAPostRemovesItsCommentsAndReactions() {
        Post p = post(other, null, "bye");
        react(p, me, ReactionType.SUPPORT);
        comment(p, me, "noo");
        em.flush();
        em.clear();

        postRepository.deleteById(p.getId());
        em.flush();
        em.clear();

        List<Long> ids = List.of(p.getId());
        assertTrue(reactionRepository.countByPostIds(ids).isEmpty());
        assertTrue(commentRepository.countByPostIds(ids).isEmpty());
        assertTrue(postRepository.findRowById(p.getId()).isEmpty());
    }

    @Test
    void oneReactionPerStudentPerPost() {
        Post p = post(other, null, "p");
        react(p, me, ReactionType.LIKE);
        em.flush();
        // IDENTITY ids make persist insert right away, so the duplicate fails on persist or flush
        assertThrows(Exception.class, () -> {
            react(p, me, ReactionType.FUNNY);
            em.flush();
        });
    }
}
