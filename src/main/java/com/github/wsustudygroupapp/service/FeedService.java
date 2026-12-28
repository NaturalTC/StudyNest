package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.AuthorDTO;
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
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Campus news feed: posts (campus-wide or for one study group), reactions and comments.
 *
 * A student can see a post if it is campus-wide, they are in its group, or they wrote it.
 * Pages are built from flat projections plus a few batched queries keyed by post id, so a
 * page costs a fixed number of queries no matter how many posts it has.
 */
@Service
public class FeedService {

    public static final int DEFAULT_LIMIT = 20;
    public static final int MAX_LIMIT = 50;
    public static final int MAX_POST_LENGTH = 5000;
    public static final int MAX_COMMENT_LENGTH = 2000;
    public static final int RECENT_COMMENTS = 2;
    public static final int POST_POINTS = 2;
    public static final int COMMENT_POINTS = 1;

    private final PostRepository postRepository;
    private final PostCommentRepository commentRepository;
    private final PostReactionRepository reactionRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final ProfileRepository profileRepository;
    private final ChatAccessService chatAccessService;
    private final NotificationService notificationService;
    private final GamificationService gamificationService;

    public FeedService(PostRepository postRepository,
                       PostCommentRepository commentRepository,
                       PostReactionRepository reactionRepository,
                       StudyGroupRepository studyGroupRepository,
                       ProfileRepository profileRepository,
                       ChatAccessService chatAccessService,
                       NotificationService notificationService,
                       GamificationService gamificationService) {
        this.postRepository = postRepository;
        this.commentRepository = commentRepository;
        this.reactionRepository = reactionRepository;
        this.studyGroupRepository = studyGroupRepository;
        this.profileRepository = profileRepository;
        this.chatAccessService = chatAccessService;
        this.notificationService = notificationService;
        this.gamificationService = gamificationService;
    }

    // ── Reading ──────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public FeedPageDTO getFeed(String email, Long before, Integer limit) {
        Profile me = currentProfile(email);
        int size = clampLimit(limit);
        List<Long> groupIds = studyGroupRepository.findIdsByMemberId(me.getId());
        List<PostRow> rows = postRepository.findFeed(me.getId(),
                groupIds.isEmpty() ? List.of(-1L) : groupIds,
                cursor(before), PageRequest.of(0, size + 1));
        return page(rows, size, me.getId());
    }

    @Transactional(readOnly = true)
    public FeedPageDTO getGroupPosts(String email, Long groupId, Long before, Integer limit) {
        Profile me = currentProfile(email);
        requireMember(groupId, me.getId());
        int size = clampLimit(limit);
        List<PostRow> rows = postRepository.findByGroup(groupId, cursor(before), PageRequest.of(0, size + 1));
        return page(rows, size, me.getId());
    }

    @Transactional(readOnly = true)
    public List<CommentDTO> getComments(String email, Long postId) {
        Profile me = currentProfile(email);
        visiblePost(postId, me.getId());
        return commentRepository.findRowsByPostId(postId).stream()
                .map(c -> toCommentDTO(c, me.getId()))
                .toList();
    }

    // ── Posts ────────────────────────────────────────────────────────

    @Transactional
    public PostDTO createPost(String email, String rawContent, Long groupId) {
        Profile me = currentProfile(email);
        String content = cleanContent(rawContent, MAX_POST_LENGTH, "Post");

        StudyGroup group = null;
        String groupName = null;
        if (groupId != null) {
            requireMember(groupId, me.getId());
            group = studyGroupRepository.getReferenceById(groupId);
            groupName = studyGroupRepository.findNameById(groupId).orElse(null);
        }

        Post post = new Post();
        post.setAuthor(me);
        post.setContent(content);
        post.setStudyGroup(group);
        post.setCreatedAt(LocalDateTime.now());
        Post saved = postRepository.save(post);

        gamificationService.awardPoints(me.getId(), POST_POINTS);

        return new PostDTO(saved.getId(), toAuthor(me), saved.getContent(), groupId, groupName,
                saved.getCreatedAt(), new LinkedHashMap<>(), 0, null, 0, List.of(), true);
    }

    @Transactional
    public void deletePost(String email, Long postId) {
        Profile me = currentProfile(email);
        PostRow post = postRepository.findRowById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        if (!post.authorId().equals(me.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only delete your own posts");
        }
        postRepository.deleteById(postId);
    }

    // ── Reactions ────────────────────────────────────────────────────

    @Transactional
    public PostDTO react(String email, Long postId, ReactionType type) {
        if (type == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reaction type is required");
        }
        Profile me = currentProfile(email);
        PostRow post = visiblePost(postId, me.getId());

        PostReaction reaction = reactionRepository.findByPostIdAndProfileId(postId, me.getId())
                .orElseGet(() -> {
                    PostReaction r = new PostReaction();
                    r.setPost(postRepository.getReferenceById(postId));
                    r.setProfile(me);
                    return r;
                });
        reaction.setType(type);
        reaction.setCreatedAt(LocalDateTime.now());
        reactionRepository.saveAndFlush(reaction);

        return assemble(List.of(post), me.getId()).get(0);
    }

    @Transactional
    public PostDTO removeReaction(String email, Long postId) {
        Profile me = currentProfile(email);
        PostRow post = visiblePost(postId, me.getId());
        reactionRepository.findByPostIdAndProfileId(postId, me.getId()).ifPresent(r -> {
            reactionRepository.delete(r);
            reactionRepository.flush();
        });
        return assemble(List.of(post), me.getId()).get(0);
    }

    // ── Comments ─────────────────────────────────────────────────────

    @Transactional
    public CommentDTO addComment(String email, Long postId, String rawContent) {
        Profile me = currentProfile(email);
        PostRow post = visiblePost(postId, me.getId());
        String content = cleanContent(rawContent, MAX_COMMENT_LENGTH, "Comment");

        PostComment comment = new PostComment();
        comment.setPost(postRepository.getReferenceById(postId));
        comment.setAuthor(me);
        comment.setContent(content);
        comment.setCreatedAt(LocalDateTime.now());
        PostComment saved = commentRepository.save(comment);

        if (!post.authorId().equals(me.getId())) {
            notificationService.notifyPostComment(profileRepository.getReferenceById(post.authorId()), me, postId);
        }
        gamificationService.awardPoints(me.getId(), COMMENT_POINTS);

        return new CommentDTO(saved.getId(), postId, toAuthor(me), saved.getContent(), saved.getCreatedAt(), true);
    }

    @Transactional
    public void deleteComment(String email, Long commentId) {
        Profile me = currentProfile(email);
        List<Object[]> owners = commentRepository.findOwnerIds(commentId);
        if (owners.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Comment not found");
        }
        Long commentAuthorId = (Long) owners.get(0)[0];
        Long postAuthorId = (Long) owners.get(0)[1];
        if (!me.getId().equals(commentAuthorId) && !me.getId().equals(postAuthorId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the comment's author or the post's author can delete it");
        }
        commentRepository.deleteById(commentId);
    }

    // ── Helpers ──────────────────────────────────────────────────────

    static int clampLimit(Integer limit) {
        if (limit == null) return DEFAULT_LIMIT;
        return Math.max(1, Math.min(MAX_LIMIT, limit));
    }

    private static long cursor(Long before) {
        return before == null ? Long.MAX_VALUE : before;
    }

    private static String cleanContent(String raw, int max, String what) {
        String content = raw == null ? "" : raw.trim();
        if (content.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, what + " can't be empty");
        }
        if (content.length() > max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    what + " is too long (max " + max + " characters)");
        }
        return content;
    }

    private Profile currentProfile(String email) {
        return chatAccessService.profileFor(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));
    }

    private void requireMember(Long groupId, Long profileId) {
        if (!studyGroupRepository.existsById(groupId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found");
        }
        if (!studyGroupRepository.existsByIdAndMembersId(groupId, profileId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not a member of this group");
        }
    }

    /** Loads a post the student is allowed to see: 404 if it doesn't exist, 403 if it's hidden from them. */
    private PostRow visiblePost(Long postId, Long profileId) {
        PostRow post = postRepository.findRowById(postId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found"));
        boolean visible = post.groupId() == null
                || post.authorId().equals(profileId)
                || studyGroupRepository.existsByIdAndMembersId(post.groupId(), profileId);
        if (!visible) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can't see this post");
        }
        return post;
    }

    /** rows holds up to size + 1 posts; the extra one only tells us whether another page exists. */
    private FeedPageDTO page(List<PostRow> rows, int size, Long meId) {
        boolean more = rows.size() > size;
        List<PostRow> pageRows = more ? rows.subList(0, size) : rows;
        Long nextBefore = more ? pageRows.get(pageRows.size() - 1).id() : null;
        return new FeedPageDTO(assemble(pageRows, meId), nextBefore);
    }

    /** Adds reaction counts, my reaction, comment counts and recent comments with one query each. */
    private List<PostDTO> assemble(List<PostRow> rows, Long meId) {
        if (rows.isEmpty()) return List.of();
        List<Long> ids = rows.stream().map(PostRow::id).toList();

        Map<Long, Map<ReactionType, Long>> counts = new HashMap<>();
        for (Object[] r : reactionRepository.countByPostIds(ids)) {
            counts.computeIfAbsent((Long) r[0], k -> new HashMap<>())
                    .put((ReactionType) r[1], ((Number) r[2]).longValue());
        }

        Map<Long, ReactionType> mine = new HashMap<>();
        for (Object[] r : reactionRepository.findTypesByProfile(meId, ids)) {
            mine.put((Long) r[0], (ReactionType) r[1]);
        }

        Map<Long, Long> commentCounts = new HashMap<>();
        for (Object[] r : commentRepository.countByPostIds(ids)) {
            commentCounts.put((Long) r[0], ((Number) r[1]).longValue());
        }

        Map<Long, List<CommentDTO>> recent = new HashMap<>();
        Set<Long> withComments = new HashSet<>(commentCounts.keySet());
        if (!withComments.isEmpty()) {
            for (CommentRow c : commentRepository.findRecentRowsByPostIds(withComments, RECENT_COMMENTS)) {
                recent.computeIfAbsent(c.postId(), k -> new ArrayList<>()).add(toCommentDTO(c, meId));
            }
        }

        List<PostDTO> out = new ArrayList<>(rows.size());
        for (PostRow p : rows) {
            Map<String, Long> reactionCounts = new LinkedHashMap<>();
            long total = 0;
            Map<ReactionType, Long> byType = counts.getOrDefault(p.id(), Map.of());
            for (ReactionType t : ReactionType.values()) {
                long n = byType.getOrDefault(t, 0L);
                if (n > 0) {
                    reactionCounts.put(t.name(), n);
                    total += n;
                }
            }
            List<CommentDTO> latest = new ArrayList<>(recent.getOrDefault(p.id(), List.of()));
            latest.sort((a, b) -> Long.compare(a.id(), b.id()));
            if (latest.size() > RECENT_COMMENTS) {
                latest = new ArrayList<>(latest.subList(latest.size() - RECENT_COMMENTS, latest.size()));
            }
            ReactionType my = mine.get(p.id());
            out.add(new PostDTO(
                    p.id(),
                    new AuthorDTO(p.authorId(), p.authorName(), p.authorMajor(), p.authorYear(), p.authorPicURL()),
                    p.content(),
                    p.groupId(),
                    p.groupName(),
                    p.createdAt(),
                    reactionCounts,
                    total,
                    my == null ? null : my.name(),
                    commentCounts.getOrDefault(p.id(), 0L),
                    latest,
                    p.authorId().equals(meId)));
        }
        return out;
    }

    private static CommentDTO toCommentDTO(CommentRow c, Long meId) {
        return new CommentDTO(c.id(), c.postId(),
                new AuthorDTO(c.authorId(), c.authorName(), c.authorMajor(), c.authorYear(), c.authorPicURL()),
                c.content(), c.createdAt(), c.authorId().equals(meId));
    }

    private static AuthorDTO toAuthor(Profile p) {
        return new AuthorDTO(p.getId(), p.getName(), p.getMajor(), p.getYear(), p.getProfilePicURL());
    }
}
