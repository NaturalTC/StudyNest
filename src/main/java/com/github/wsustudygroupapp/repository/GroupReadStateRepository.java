package com.github.wsustudygroupapp.repository;

import com.github.wsustudygroupapp.model.GroupReadState;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GroupReadStateRepository extends JpaRepository<GroupReadState, Long> {

    Optional<GroupReadState> findByProfileIdAndStudyGroupId(Long profileId, Long studyGroupId);

    List<GroupReadState> findByProfileId(Long profileId);
}
