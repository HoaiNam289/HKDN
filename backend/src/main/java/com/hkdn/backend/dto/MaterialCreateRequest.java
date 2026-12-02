package com.hkdn.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record MaterialCreateRequest(
        @NotBlank(message = "Tiêu đề học liệu không được để trống")
        @Size(max = 255, message = "Tiêu đề tối đa 255 ký tự")
        String title,

        @Size(max = 255, message = "Tên tác giả tối đa 255 ký tự")
        String author,

        String description,

        @Size(max = 120, message = "Tên môn học tối đa 120 ký tự")
        String subject,

        UUID subjectId,
        UUID materialTypeId
) {}
