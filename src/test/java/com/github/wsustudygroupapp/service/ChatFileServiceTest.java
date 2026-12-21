package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.GroupFileDTO;
import com.github.wsustudygroupapp.dto.MessageDTO;
import com.github.wsustudygroupapp.model.Message;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.MessageRepository;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class ChatFileServiceTest {

    @Mock private StudyGroupRepository studyGroupRepository;
    @Mock private ProfileRepository profileRepository;
    @Mock private MessageRepository messageRepository;
    @Mock private S3Service s3Service;
    @Mock private GamificationService gamificationService;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private NotificationService notificationService;

    private ChatFileService chatFileService;

    private static final String EMAIL = "student@westfield.ma.edu";
    private static final String DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    private Profile me;
    private StudyGroup group;

    @BeforeEach
    void setup() {
        me = new Profile();
        me.setId(1L);
        me.setName("Jamie");
        group = new StudyGroup();
        group.setId(4L);
        group.setMembers(List.of(me));
        lenient().when(profileRepository.findByUserEmail(EMAIL)).thenReturn(Optional.of(me));
        lenient().when(studyGroupRepository.findById(4L)).thenReturn(Optional.of(group));
        // the real membership check, backed by the mocked repositories
        ChatAccessService access = new ChatAccessService(profileRepository, studyGroupRepository);
        chatFileService = new ChatFileService(access, studyGroupRepository, messageRepository,
                s3Service, gamificationService, messagingTemplate, notificationService);
    }

    private MockMultipartFile file(String name, String type, int bytes) {
        return new MockMultipartFile("file", name, type, new byte[bytes]);
    }

    private void stubUpload() throws Exception {
        when(s3Service.uploadChatFile(any(), anyLong(), anyString(), anyString(), anyString())).thenReturn("https://s3/f");
    }

    @Test
    void uploadsSavesAndBroadcasts() throws Exception {
        when(s3Service.uploadChatFile(any(), eq(4L), eq("application/pdf"), eq(".pdf"), eq("Week 5 notes.pdf")))
                .thenReturn("https://s3/notes.pdf");

        MessageDTO dto = chatFileService.sendFile(4L, EMAIL, file("Week 5 notes.pdf", "application/pdf", 2048), "  read before friday ");

        assertEquals("https://s3/notes.pdf", dto.getFileUrl());
        assertEquals("Week 5 notes.pdf", dto.getFileName());
        assertEquals(2048L, dto.getFileSize());
        assertEquals("application/pdf", dto.getFileType());
        assertEquals("read before friday", dto.getContent());
        assertEquals("Jamie", dto.getSenderName());
        assertNull(dto.getImageUrl());

        ArgumentCaptor<Message> saved = ArgumentCaptor.forClass(Message.class);
        verify(messageRepository).save(saved.capture());
        assertEquals("https://s3/notes.pdf", saved.getValue().getFileUrl());
        assertEquals("Week 5 notes.pdf", saved.getValue().getFileName());
        assertEquals(2048L, saved.getValue().getFileSize());
        assertSame(me, saved.getValue().getSender());
        assertSame(group, saved.getValue().getStudyGroup());
        verify(messagingTemplate).convertAndSend("/topic/chat/4", dto);
        verify(gamificationService).awardPoints(1L, 1);
    }

    @Test
    void captionMentionsNotifyClassmates() throws Exception {
        stubUpload();
        chatFileService.sendFile(4L, EMAIL, file("guide.pdf", "application/pdf", 10), "@everyone study guide");
        verify(notificationService).notifyMentions(group, me, "@everyone study guide");
    }

    @Test
    void mentionFailureStillSendsTheFile() throws Exception {
        stubUpload();
        doThrow(new RuntimeException("db down")).when(notificationService).notifyMentions(any(), any(), anyString());
        MessageDTO dto = chatFileService.sendFile(4L, EMAIL, file("guide.pdf", "application/pdf", 10), "@Sam look");
        assertEquals("https://s3/f", dto.getFileUrl());
        verify(messagingTemplate).convertAndSend("/topic/chat/4", dto);
    }

    @ParameterizedTest
    @CsvSource({
            "notes.pdf, application/pdf, application/pdf",
            "essay.doc, application/msword, application/msword",
            "essay.docx, " + DOCX + ", " + DOCX,
            "slides.ppt, application/vnd.ms-powerpoint, application/vnd.ms-powerpoint",
            "slides.pptx, application/vnd.openxmlformats-officedocument.presentationml.presentation, application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "grades.xls, application/vnd.ms-excel, application/vnd.ms-excel",
            "grades.xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "data.csv, text/csv, text/csv",
            "data.csv, application/vnd.ms-excel, text/csv",
            "README.TXT, text/plain; charset=utf-8, text/plain",
            "project.zip, application/x-zip-compressed, application/zip",
            "SCAN.PDF, APPLICATION/PDF, application/pdf",
    })
    void acceptsAllowedTypes(String name, String sentType, String storedType) throws Exception {
        stubUpload();
        MessageDTO dto = chatFileService.sendFile(4L, EMAIL, file(name, sentType, 10), null);
        String ext = name.substring(name.lastIndexOf('.')).toLowerCase();
        verify(s3Service).uploadChatFile(any(), eq(4L), eq(storedType), eq(ext), eq(name));
        assertEquals(storedType, dto.getFileType());
    }

    @ParameterizedTest
    @CsvSource({
            "page.html, text/html",
            "run.exe, application/x-msdownload",
            "pic.png, image/png",
            "script.js, text/javascript",
            "noextension, application/pdf",
    })
    void rejectsDisallowedTypes(String name, String type) {
        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> chatFileService.sendFile(4L, EMAIL, file(name, type, 10), null));
        assertEquals(HttpStatus.BAD_REQUEST, e.getStatusCode());
        verifyNoInteractions(s3Service);
        verify(messageRepository, never()).save(any());
    }

    @ParameterizedTest
    @CsvSource({
            "notes.pdf, text/html",          // allowed extension, dangerous type
            "malware.exe, application/pdf",  // allowed type, dangerous extension
            "notes.pdf.exe, application/pdf",
            "slides.pptx, application/pdf",  // both allowed but they don't match
            "notes.pdf, ''",                 // no type at all
    })
    void rejectsDisguisedFiles(String name, String type) {
        assertThrows(ResponseStatusException.class,
                () -> chatFileService.sendFile(4L, EMAIL, file(name, type, 10), null));
        verifyNoInteractions(s3Service);
    }

    @Test
    void rejectsFilesOver10Mb() {
        assertThrows(ResponseStatusException.class,
                () -> chatFileService.sendFile(4L, EMAIL, file("big.pdf", "application/pdf", (int) ChatFileService.MAX_BYTES + 1), null));
        verifyNoInteractions(s3Service);
    }

    @Test
    void acceptsExactly10Mb() throws Exception {
        stubUpload();
        chatFileService.sendFile(4L, EMAIL, file("big.pdf", "application/pdf", (int) ChatFileService.MAX_BYTES), null);
        verify(messageRepository).save(any());
    }

    @Test
    void rejectsEmptyFiles() {
        assertThrows(ResponseStatusException.class,
                () -> chatFileService.sendFile(4L, EMAIL, file("empty.pdf", "application/pdf", 0), null));
        verifyNoInteractions(s3Service);
    }

    @Test
    void rejectsLongCaptions() {
        String caption = "x".repeat(ChatFileService.MAX_CAPTION + 1);
        assertThrows(ResponseStatusException.class,
                () -> chatFileService.sendFile(4L, EMAIL, file("notes.pdf", "application/pdf", 10), caption));
        verifyNoInteractions(s3Service);
    }

    @Test
    void rejectsNonMembersWith403() {
        Profile other = new Profile();
        other.setId(99L);
        group.setMembers(List.of(other));
        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> chatFileService.sendFile(4L, EMAIL, file("notes.pdf", "application/pdf", 10), null));
        assertEquals(HttpStatus.FORBIDDEN, e.getStatusCode());
        verifyNoInteractions(s3Service);
        verify(messageRepository, never()).save(any());
        verifyNoInteractions(messagingTemplate);
    }

    @Test
    void cleansFileNames() {
        assertEquals("notes.pdf", ChatFileService.cleanName("C:\\Users\\me\\notes.pdf"));
        assertEquals("notes.pdf", ChatFileService.cleanName("../../etc/notes.pdf"));
        assertEquals("a b.pdf", ChatFileService.cleanName("a\u0000   b.pdf"));
        assertEquals("script.txt", ChatFileService.cleanName("<script>.txt"));
        assertEquals("file", ChatFileService.cleanName(null));
        assertEquals("env.txt", ChatFileService.cleanName("...env.txt"));
        String longName = "n".repeat(400) + ".docx";
        String cleaned = ChatFileService.cleanName(longName);
        assertEquals(255, cleaned.length());
        assertTrue(cleaned.endsWith(".docx"));
    }

    @Test
    void listsPhotosAndFilesNewestFirstForMembers() {
        Message pdf = new Message();
        pdf.setId(9L);
        pdf.setSender(me);
        pdf.setFileUrl("https://s3/a.pdf");
        pdf.setFileName("a.pdf");
        pdf.setFileSize(100L);
        pdf.setFileType("application/pdf");
        pdf.setSentAt(LocalDateTime.of(2026, 4, 2, 10, 0));
        Message photo = new Message();
        photo.setId(3L);
        photo.setSenderName("Former student");
        photo.setImageUrl("https://s3/b.png");
        photo.setSentAt(LocalDateTime.of(2026, 4, 1, 10, 0));
        when(messageRepository.findSharedFiles(4L)).thenReturn(List.of(pdf, photo));

        List<GroupFileDTO> files = chatFileService.listFiles(4L, EMAIL);

        assertEquals(2, files.size());
        assertEquals(new GroupFileDTO(9L, "file", "https://s3/a.pdf", "a.pdf", 100L, "application/pdf", "Jamie", pdf.getSentAt()), files.get(0));
        assertEquals(new GroupFileDTO(3L, "photo", "https://s3/b.png", null, null, null, "Former student", photo.getSentAt()), files.get(1));
    }

    @Test
    void listFilesIsMembersOnly() {
        Profile other = new Profile();
        other.setId(99L);
        group.setMembers(List.of(other));
        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> chatFileService.listFiles(4L, EMAIL));
        assertEquals(HttpStatus.FORBIDDEN, e.getStatusCode());
        verify(messageRepository, never()).findSharedFiles(any());
    }

    @Test
    void listFilesRefusesUnknownUsers() {
        when(profileRepository.findByUserEmail("stranger@x.edu")).thenReturn(Optional.empty());
        assertThrows(ResponseStatusException.class, () -> chatFileService.listFiles(4L, "stranger@x.edu"));
        verify(messageRepository, never()).findSharedFiles(any());
    }
}
