package com.github.wsustudygroupapp.controller;

import com.github.wsustudygroupapp.dto.CommentDTO;
import com.github.wsustudygroupapp.dto.CreateCommentRequest;
import com.github.wsustudygroupapp.dto.CreatePostRequest;
import com.github.wsustudygroupapp.dto.FeedPageDTO;
import com.github.wsustudygroupapp.dto.PostDTO;
import com.github.wsustudygroupapp.dto.ReactionRequest;
import com.github.wsustudygroupapp.service.FeedService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Tag(name = "Feed", description = "Campus news feed: posts, reactions and comments")
@RestController
public class FeedController {

    private final FeedService feedService;

    public FeedController(FeedService feedService) {
        this.feedService = feedService;
    }

    @Operation(summary = "Get the feed: campus posts, posts in my groups and my own posts, newest first")
    @GetMapping("/feed")
    public ResponseEntity<FeedPageDTO> getFeed(@AuthenticationPrincipal UserDetails user,
                                               @RequestParam(required = false) Long before,
                                               @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(feedService.getFeed(user.getUsername(), before, limit));
    }

    @Operation(summary = "Get posts in one study group (members only), newest first")
    @GetMapping("/groups/{groupId}/posts")
    public ResponseEntity<FeedPageDTO> getGroupPosts(@AuthenticationPrincipal UserDetails user,
                                                     @PathVariable Long groupId,
                                                     @RequestParam(required = false) Long before,
                                                     @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(feedService.getGroupPosts(user.getUsername(), groupId, before, limit));
    }

    @Operation(summary = "Create a post (campus-wide, or in a group I'm a member of)")
    @PostMapping("/posts")
    public ResponseEntity<PostDTO> createPost(@AuthenticationPrincipal UserDetails user,
                                              @RequestBody CreatePostRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(feedService.createPost(user.getUsername(), request.content(), request.groupId()));
    }

    @Operation(summary = "Delete my post")
    @DeleteMapping("/posts/{postId}")
    public ResponseEntity<Void> deletePost(@AuthenticationPrincipal UserDetails user, @PathVariable Long postId) {
        feedService.deletePost(user.getUsername(), postId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "React to a post (replaces my previous reaction)")
    @PutMapping("/posts/{postId}/reaction")
    public ResponseEntity<PostDTO> react(@AuthenticationPrincipal UserDetails user,
                                         @PathVariable Long postId,
                                         @RequestBody(required = false) ReactionRequest request) {
        if (request == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reaction type is required");
        return ResponseEntity.ok(feedService.react(user.getUsername(), postId, request.type()));
    }

    @Operation(summary = "Remove my reaction from a post")
    @DeleteMapping("/posts/{postId}/reaction")
    public ResponseEntity<PostDTO> removeReaction(@AuthenticationPrincipal UserDetails user, @PathVariable Long postId) {
        return ResponseEntity.ok(feedService.removeReaction(user.getUsername(), postId));
    }

    @Operation(summary = "List a post's comments, oldest first")
    @GetMapping("/posts/{postId}/comments")
    public ResponseEntity<List<CommentDTO>> getComments(@AuthenticationPrincipal UserDetails user,
                                                        @PathVariable Long postId) {
        return ResponseEntity.ok(feedService.getComments(user.getUsername(), postId));
    }

    @Operation(summary = "Comment on a post")
    @PostMapping("/posts/{postId}/comments")
    public ResponseEntity<CommentDTO> addComment(@AuthenticationPrincipal UserDetails user,
                                                 @PathVariable Long postId,
                                                 @RequestBody CreateCommentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(feedService.addComment(user.getUsername(), postId, request.content()));
    }

    @Operation(summary = "Delete a comment (its author or the post's author)")
    @DeleteMapping("/comments/{commentId}")
    public ResponseEntity<Void> deleteComment(@AuthenticationPrincipal UserDetails user, @PathVariable Long commentId) {
        feedService.deleteComment(user.getUsername(), commentId);
        return ResponseEntity.noContent().build();
    }
}
