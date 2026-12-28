package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.CommentDTO;
import com.github.wsustudygroupapp.dto.CommentRow;
import com.github.wsustudygroupapp.dto.FeedPageDTO;
import com.github.wsustudygroupapp.dto.PostDTO;
import com.github.wsustudygroupapp.dto.PostRow;
import com.github.wsustudygroupapp.model.Post;
import com.github.wsustudygroupapp.model.PostComment;
import com.github.wsustudygroupapp.model.PostReaction;
import com.github.wsustudygroupapp.model.PostReaction.ReactionType;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.PostCommentRepository;
import com.github.wsustudygroupapp.repository.PostReactionRepository;
import com.github.wsustudygroupapp.repository.PostRepository;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FeedServiceTest {

    @Mock private PostRepository postRepository;
    @Mock private PostCommentRepository commentRepository;
    @Mock private PostReactionRepository reactionRepository;
    @Mock private StudyGroupRepository studyGroupRepository;
    @Mock private ProfileRepository profileRepository;
    @Mock private ChatAccessService chatAccessService;
    @Mock private NotificationService notificationService;
    @Mock private GamificationService gamificationService;

    @InjectMocks private FeedService feedService;

    private static final String EMAIL = "student@westfield.ma.edu";
    private static final long ME = 1L;
    private static final long OTHER = 2L;
    private static final long MY_GROUP = 10L;
    private static final long OTHER_GROUP = 20L;

    private Profile me;

    @BeforeEach
    void setup() {
        me = new Profile();
        me.setId(ME);
        me.setName("Jamie Chen");
        me.setMajor("Computer Science");
        me.setYear("Junior");
        lenient().when(chatAccessService.profileFor(EMAIL)).thenReturn(Optional.of(me));
        lenient().when(studyGroupRepository.existsById(anyLong())).thenReturn(true);
        lenient().when(studyGroupRepository.existsByIdAndMembersId(MY_GROUP, ME)).thenReturn(true);
        lenient().when(studyGroupRepository.existsByIdAndMembersId(OTHER_GROUP, ME)).thenReturn(false);
    }

    private static PostRow row(long id, long authorId, Long groupId) {
        return new PostRow(id, authorId, "Author " + authorId, "Math", "Senior", null,
                "post " + id, groupId, groupId == null ? null : "Group " + groupId, LocalDateTime.now());
    }

    private static CommentRow comment(long id, long postId, long authorId) {
        return new CommentRow(id, postId, authorId, "Author " + authorId, "Math", "Senior", null,
                "comment " + id, LocalDateTime.now());
    }

    private void postExists(PostRow row) {
        when(postRepository.findRowById(row.id())).thenReturn(Optional.of(row));
    }

    private static ResponseStatusException assertStatus(HttpStatus status, Runnable call) {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, call::run);
        assertEquals(status, ex.getStatusCode());
        return ex;
    }

    // ── Feed + pagination ────────────────────────────────────────────

    @Test
    void getFeed_queriesWithMyGroupsAndDefaultPage() {
        when(studyGroupRepository.findIdsByMemberId(ME)).thenReturn(List.of(MY_GROUP));
        when(postRepository.findFeed(eq(ME), anyCollection(), anyLong(), any())).thenReturn(List.of());

        FeedPageDTO page = feedService.getFeed(EMAIL, null, null);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(postRepository).findFeed(eq(ME), eq(List.of(MY_GROUP)), eq(Long.MAX_VALUE), pageable.capture());
        assertEquals(FeedService.DEFAULT_LIMIT + 1, pageable.getValue().getPageSize());
        assertTrue(page.posts().isEmpty());
        assertNull(page.nextBefore());
    }

    @Test
    void getFeed_withNoGroupsUsesSentinelSoInClauseIsNeverEmpty() {
        when(studyGroupRepository.findIdsByMemberId(ME)).thenReturn(List.of());
        when(postRepository.findFeed(eq(ME), anyCollection(), anyLong(), any())).thenReturn(List.of());

        feedService.getFeed(EMAIL, 50L, 5);

        verify(postRepository).findFeed(eq(ME), eq(List.of(-1L)), eq(50L), any());
    }

    @Test
    void getFeed_clampsLimit() {
        assertEquals(20, FeedService.clampLimit(null));
        assertEquals(1, FeedService.clampLimit(0));
        assertEquals(1, FeedService.clampLimit(-7));
        assertEquals(50, FeedService.clampLimit(500));
        assertEquals(12, FeedService.clampLimit(12));

        when(studyGroupRepository.findIdsByMemberId(ME)).thenReturn(List.of());
        when(postRepository.findFeed(eq(ME), anyCollection(), anyLong(), any())).thenReturn(List.of());
        feedService.getFeed(EMAIL, null, 1000);
        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(postRepository).findFeed(eq(ME), anyCollection(), anyLong(), pageable.capture());
        assertEquals(51, pageable.getValue().getPageSize());
    }

    @Test
    void getFeed_setsNextBeforeOnlyWhenAnotherPageExists() {
        when(studyGroupRepository.findIdsByMemberId(ME)).thenReturn(List.of());
        // limit 2, repository returns 3 → there is more
        when(postRepository.findFeed(eq(ME), anyCollection(), anyLong(), any()))
                .thenReturn(List.of(row(9, OTHER, null), row(7, ME, null), row(4, OTHER, null)));

        FeedPageDTO page = feedService.getFeed(EMAIL, null, 2);

        assertEquals(List.of(9L, 7L), page.posts().stream().map(PostDTO::id).toList());
        assertEquals(7L, page.nextBefore());
    }

    @Test
    void getFeed_lastPageHasNoCursor() {
        when(studyGroupRepository.findIdsByMemberId(ME)).thenReturn(List.of());
        when(postRepository.findFeed(eq(ME), anyCollection(), anyLong(), any()))
                .thenReturn(List.of(row(3, OTHER, null)));

        FeedPageDTO page = feedService.getFeed(EMAIL, 4L, 2);

        assertEquals(1, page.posts().size());
        assertNull(page.nextBefore());
    }

    @Test
    void getFeed_fillsCountsMyReactionAndRecentComments() {
        when(studyGroupRepository.findIdsByMemberId(ME)).thenReturn(List.of(MY_GROUP));
        when(postRepository.findFeed(eq(ME), anyCollection(), anyLong(), any()))
                .thenReturn(List.of(row(5, OTHER, MY_GROUP), row(3, ME, null)));
        when(reactionRepository.countByPostIds(List.of(5L, 3L))).thenReturn(List.of(
                new Object[]{5L, ReactionType.LIKE, 3L},
                new Object[]{5L, ReactionType.FUNNY, 1L}));
        when(reactionRepository.findTypesByProfile(ME, List.of(5L, 3L)))
                .thenReturn(List.<Object[]>of(new Object[]{5L, ReactionType.FUNNY}));
        when(commentRepository.countByPostIds(List.of(5L, 3L)))
                .thenReturn(List.<Object[]>of(new Object[]{5L, 4L}));
        // repository order isn't trusted: the service sorts oldest first
        when(commentRepository.findRecentRowsByPostIds(anyCollection(), eq(2L)))
                .thenReturn(List.of(comment(41, 5, ME), comment(40, 5, OTHER)));

        List<PostDTO> posts = feedService.getFeed(EMAIL, null, null).posts();

        PostDTO first = posts.get(0);
        assertEquals(Map.of("LIKE", 3L, "FUNNY", 1L), first.reactionCounts());
        assertEquals(4, first.totalReactions());
        assertEquals("FUNNY", first.myReaction());
        assertEquals(4, first.commentCount());
        assertEquals(List.of(40L, 41L), first.recentComments().stream().map(CommentDTO::id).toList());
        assertFalse(first.recentComments().get(0).mine());
        assertTrue(first.recentComments().get(1).mine());
        assertEquals("Group 10", first.groupName());
        assertFalse(first.mine());

        PostDTO second = posts.get(1);
        assertTrue(second.reactionCounts().isEmpty());
        assertEquals(0, second.totalReactions());
        assertNull(second.myReaction());
        assertEquals(0, second.commentCount());
        assertTrue(second.recentComments().isEmpty());
        assertTrue(second.mine());
    }

    @Test
    void getGroupPosts_nonMemberIsForbidden() {
        assertStatus(HttpStatus.FORBIDDEN, () -> feedService.getGroupPosts(EMAIL, OTHER_GROUP, null, null));
        verify(postRepository, never()).findByGroup(anyLong(), anyLong(), any());
    }

    @Test
    void getGroupPosts_unknownGroupIsNotFound() {
        when(studyGroupRepository.existsById(99L)).thenReturn(false);
        assertStatus(HttpStatus.NOT_FOUND, () -> feedService.getGroupPosts(EMAIL, 99L, null, null));
    }

    @Test
    void getGroupPosts_memberGetsGroupPage() {
        when(postRepository.findByGroup(eq(MY_GROUP), eq(Long.MAX_VALUE), any()))
                .thenReturn(List.of(row(8, OTHER, MY_GROUP)));

        FeedPageDTO page = feedService.getGroupPosts(EMAIL, MY_GROUP, null, 10);

        assertEquals(1, page.posts().size());
        assertEquals(MY_GROUP, page.posts().get(0).groupId());
    }

    // ── Creating + deleting posts ────────────────────────────────────

    @Test
    void createPost_campusWideTrimsAwardsPointsAndIsMine() {
        when(postRepository.save(any(Post.class))).thenAnswer(inv -> {
            Post p = inv.getArgument(0);
            p.setId(77L);
            return p;
        });

        PostDTO dto = feedService.createPost(EMAIL, "   Anyone up for CS 101 review?  ", null);

        assertEquals(77L, dto.id());
        assertEquals("Anyone up for CS 101 review?", dto.content());
        assertNull(dto.groupId());
        assertTrue(dto.mine());
        assertEquals(0, dto.totalReactions());
        assertEquals("Jamie Chen", dto.author().name());
        assertNotNull(dto.createdAt());
        verify(gamificationService).awardPoints(ME, 2);
    }

    @Test
    void createPost_inMyGroupSetsGroup() {
        StudyGroup ref = new StudyGroup();
        ref.setId(MY_GROUP);
        when(studyGroupRepository.getReferenceById(MY_GROUP)).thenReturn(ref);
        when(studyGroupRepository.findNameById(MY_GROUP)).thenReturn(Optional.of("Calc Crew"));
        when(postRepository.save(any(Post.class))).thenAnswer(inv -> inv.getArgument(0));

        PostDTO dto = feedService.createPost(EMAIL, "Quiz tomorrow", MY_GROUP);

        ArgumentCaptor<Post> saved = ArgumentCaptor.forClass(Post.class);
        verify(postRepository).save(saved.capture());
        assertSame(ref, saved.getValue().getStudyGroup());
        assertEquals(MY_GROUP, dto.groupId());
        assertEquals("Calc Crew", dto.groupName());
    }

    @Test
    void createPost_inGroupImNotInIsForbidden() {
        assertStatus(HttpStatus.FORBIDDEN, () -> feedService.createPost(EMAIL, "hi", OTHER_GROUP));
        verify(postRepository, never()).save(any());
        verifyNoInteractions(gamificationService);
    }

    @Test
    void createPost_rejectsEmptyBlankAndTooLong() {
        assertStatus(HttpStatus.BAD_REQUEST, () -> feedService.createPost(EMAIL, null, null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> feedService.createPost(EMAIL, "", null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> feedService.createPost(EMAIL, "  \n\t ", null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> feedService.createPost(EMAIL, "x".repeat(5001), null));
        verify(postRepository, never()).save(any());
    }

    @Test
    void createPost_acceptsExactlyMaxLengthAfterTrim() {
        when(postRepository.save(any(Post.class))).thenAnswer(inv -> inv.getArgument(0));
        PostDTO dto = feedService.createPost(EMAIL, "  " + "x".repeat(5000) + "  ", null);
        assertEquals(5000, dto.content().length());
    }

    @Test
    void deletePost_authorCanDelete() {
        postExists(row(5, ME, null));
        feedService.deletePost(EMAIL, 5L);
        verify(postRepository).deleteById(5L);
    }

    @Test
    void deletePost_othersCannot() {
        postExists(row(5, OTHER, null));
        assertStatus(HttpStatus.FORBIDDEN, () -> feedService.deletePost(EMAIL, 5L));
        verify(postRepository, never()).deleteById(any());
    }

    @Test
    void deletePost_unknownIsNotFound() {
        when(postRepository.findRowById(5L)).thenReturn(Optional.empty());
        assertStatus(HttpStatus.NOT_FOUND, () -> feedService.deletePost(EMAIL, 5L));
    }

    // ── Reactions ────────────────────────────────────────────────────

    @Test
    void react_addsNewReactionAndReturnsUpdatedCounts() {
        postExists(row(5, OTHER, null));
        Post ref = new Post();
        ref.setId(5L);
        when(postRepository.getReferenceById(5L)).thenReturn(ref);
        when(reactionRepository.findByPostIdAndProfileId(5L, ME)).thenReturn(Optional.empty());
        when(reactionRepository.countByPostIds(List.of(5L)))
                .thenReturn(List.<Object[]>of(new Object[]{5L, ReactionType.HELPFUL, 1L}));
        when(reactionRepository.findTypesByProfile(ME, List.of(5L)))
                .thenReturn(List.<Object[]>of(new Object[]{5L, ReactionType.HELPFUL}));

        PostDTO dto = feedService.react(EMAIL, 5L, ReactionType.HELPFUL);

        ArgumentCaptor<PostReaction> saved = ArgumentCaptor.forClass(PostReaction.class);
        verify(reactionRepository).saveAndFlush(saved.capture());
        assertEquals(ReactionType.HELPFUL, saved.getValue().getType());
        assertSame(me, saved.getValue().getProfile());
        assertSame(ref, saved.getValue().getPost());
        assertEquals(Map.of("HELPFUL", 1L), dto.reactionCounts());
        assertEquals(1, dto.totalReactions());
        assertEquals("HELPFUL", dto.myReaction());
    }

    @Test
    void react_replacesExistingReaction() {
        postExists(row(5, OTHER, null));
        PostReaction existing = new PostReaction();
        existing.setId(3L);
        existing.setType(ReactionType.LIKE);
        when(reactionRepository.findByPostIdAndProfileId(5L, ME)).thenReturn(Optional.of(existing));

        feedService.react(EMAIL, 5L, ReactionType.CELEBRATE);

        verify(reactionRepository).saveAndFlush(existing);
        assertEquals(ReactionType.CELEBRATE, existing.getType());
        verify(postRepository, never()).getReferenceById(any());
    }

    @Test
    void removeReaction_deletesMine() {
        postExists(row(5, OTHER, null));
        PostReaction existing = new PostReaction();
        when(reactionRepository.findByPostIdAndProfileId(5L, ME)).thenReturn(Optional.of(existing));

        PostDTO dto = feedService.removeReaction(EMAIL, 5L);

        verify(reactionRepository).delete(existing);
        assertNull(dto.myReaction());
        assertEquals(0, dto.totalReactions());
    }

    @Test
    void removeReaction_withoutOneIsANoOp() {
        postExists(row(5, OTHER, null));
        when(reactionRepository.findByPostIdAndProfileId(5L, ME)).thenReturn(Optional.empty());

        feedService.removeReaction(EMAIL, 5L);

        verify(reactionRepository, never()).delete(any());
    }

    @Test
    void react_requiresType() {
        assertStatus(HttpStatus.BAD_REQUEST, () -> feedService.react(EMAIL, 5L, null));
        verifyNoInteractions(reactionRepository);
    }

    @Test
    void react_onHiddenPostIsForbiddenAndUnknownIsNotFound() {
        postExists(row(5, OTHER, OTHER_GROUP));
        assertStatus(HttpStatus.FORBIDDEN, () -> feedService.react(EMAIL, 5L, ReactionType.LIKE));

        when(postRepository.findRowById(6L)).thenReturn(Optional.empty());
        assertStatus(HttpStatus.NOT_FOUND, () -> feedService.react(EMAIL, 6L, ReactionType.LIKE));
        verify(reactionRepository, never()).saveAndFlush(any());
    }

    // ── Visibility ───────────────────────────────────────────────────

    @Test
    void visibility_campusMemberGroupAndOwnPostsAreVisible() {
        postExists(row(1, OTHER, null));        // campus-wide
        postExists(row(2, OTHER, MY_GROUP));    // group I'm in
        postExists(row(3, ME, OTHER_GROUP));    // my own post in a group I left
        when(commentRepository.findRowsByPostId(anyLong())).thenReturn(List.of());

        assertDoesNotThrow(() -> feedService.getComments(EMAIL, 1L));
        assertDoesNotThrow(() -> feedService.getComments(EMAIL, 2L));
        assertDoesNotThrow(() -> feedService.getComments(EMAIL, 3L));
    }

    @Test
    void visibility_nonMemberGroupPostIsHidden() {
        postExists(row(4, OTHER, OTHER_GROUP));
        assertStatus(HttpStatus.FORBIDDEN, () -> feedService.getComments(EMAIL, 4L));
        verify(commentRepository, never()).findRowsByPostId(any());
    }

    // ── Comments ─────────────────────────────────────────────────────

    @Test
    void getComments_returnsOldestFirstWithMineFlag() {
        postExists(row(5, OTHER, null));
        when(commentRepository.findRowsByPostId(5L)).thenReturn(List.of(comment(1, 5, OTHER), comment(2, 5, ME)));

        List<CommentDTO> comments = feedService.getComments(EMAIL, 5L);

        assertEquals(List.of(1L, 2L), comments.stream().map(CommentDTO::id).toList());
        assertFalse(comments.get(0).mine());
        assertTrue(comments.get(1).mine());
    }

    @Test
    void addComment_onSomeoneElsesPostNotifiesThemAndAwardsPoint() {
        postExists(row(5, OTHER, null));
        Profile author = new Profile();
        author.setId(OTHER);
        when(profileRepository.getReferenceById(OTHER)).thenReturn(author);
        when(commentRepository.save(any(PostComment.class))).thenAnswer(inv -> {
            PostComment c = inv.getArgument(0);
            c.setId(900L);
            return c;
        });

        CommentDTO dto = feedService.addComment(EMAIL, 5L, "  Count me in!  ");

        assertEquals(900L, dto.id());
        assertEquals(5L, dto.postId());
        assertEquals("Count me in!", dto.content());
        assertTrue(dto.mine());
        verify(notificationService).notifyPostComment(author, me, 5L);
        verify(gamificationService).awardPoints(ME, 1);
    }

    @Test
    void addComment_onMyOwnPostDoesNotNotify() {
        postExists(row(5, ME, null));
        when(commentRepository.save(any(PostComment.class))).thenAnswer(inv -> inv.getArgument(0));

        feedService.addComment(EMAIL, 5L, "edit: room 204");

        verifyNoInteractions(notificationService);
        verify(gamificationService).awardPoints(ME, 1);
    }

    @Test
    void addComment_onHiddenPostIsForbidden() {
        postExists(row(5, OTHER, OTHER_GROUP));
        assertStatus(HttpStatus.FORBIDDEN, () -> feedService.addComment(EMAIL, 5L, "hi"));
        verify(commentRepository, never()).save(any());
        verifyNoInteractions(notificationService);
    }

    @Test
    void addComment_validatesContent() {
        postExists(row(5, OTHER, null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> feedService.addComment(EMAIL, 5L, "   "));
        assertStatus(HttpStatus.BAD_REQUEST, () -> feedService.addComment(EMAIL, 5L, "y".repeat(2001)));
        verify(commentRepository, never()).save(any());
    }

    @Test
    void deleteComment_byCommentAuthor() {
        when(commentRepository.findOwnerIds(9L)).thenReturn(List.<Object[]>of(new Object[]{ME, OTHER}));
        feedService.deleteComment(EMAIL, 9L);
        verify(commentRepository).deleteById(9L);
    }

    @Test
    void deleteComment_byPostAuthor() {
        when(commentRepository.findOwnerIds(9L)).thenReturn(List.<Object[]>of(new Object[]{OTHER, ME}));
        feedService.deleteComment(EMAIL, 9L);
        verify(commentRepository).deleteById(9L);
    }

    @Test
    void deleteComment_byAnyoneElseIsForbidden() {
        when(commentRepository.findOwnerIds(9L)).thenReturn(List.<Object[]>of(new Object[]{OTHER, 3L}));
        assertStatus(HttpStatus.FORBIDDEN, () -> feedService.deleteComment(EMAIL, 9L));
        verify(commentRepository, never()).deleteById(any());
    }

    @Test
    void deleteComment_unknownIsNotFound() {
        when(commentRepository.findOwnerIds(9L)).thenReturn(new ArrayList<>());
        assertStatus(HttpStatus.NOT_FOUND, () -> feedService.deleteComment(EMAIL, 9L));
    }

    @Test
    void unknownUserGetsNotFound() {
        when(chatAccessService.profileFor("ghost@westfield.ma.edu")).thenReturn(Optional.empty());
        assertStatus(HttpStatus.NOT_FOUND, () -> feedService.getFeed("ghost@westfield.ma.edu", null, null));
    }
}
