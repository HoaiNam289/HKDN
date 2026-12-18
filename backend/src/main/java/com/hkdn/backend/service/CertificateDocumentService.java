package com.hkdn.backend.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.hkdn.backend.entity.Certificate;
import org.apache.pdfbox.cos.COSArray;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.cos.COSString;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.stereotype.Service;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
public class CertificateDocumentService {
    /**
     * PDF chung chi. Chung chi da phat hanh bang mau cu (ma bam da luu khop voi mau cu) giu nguyen
     * mau cu de van xac thuc duoc; chung chi moi dung mau tieng Viet.
     */
    public byte[] pdf(Certificate certificate) {
        String storedHash = certificate.getContentHash();
        if (storedHash != null && !storedHash.isBlank()) {
            byte[] legacy = legacyPdf(certificate);
            if (sha256(legacy).equalsIgnoreCase(storedHash)) {
                return legacy;
            }
        }
        return unicodePdf(certificate);
    }

    /** Cung dinh dang voi HashService (hex chu thuong). */
    private static String sha256(byte[] data) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    static final String FONT_REGULAR = "/fonts/DejaVuSans.ttf";
    static final String FONT_BOLD = "/fonts/DejaVuSans-Bold.ttf";
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy")
            .withZone(ZoneId.of("Asia/Ho_Chi_Minh"));
    private static final String FOOTER = "Chứng chỉ được ký số RSASSA-PSS / SHA-256 và lưu mã băm khi phát hành. "
            + "Quét mã QR hoặc nhập mã chứng chỉ tại trang Xác thực chứng chỉ của EduCertify để kiểm tra.";

    /**
     * Mau PDF tieng Viet (font Unicode DejaVu Sans, co ma QR). Khong in ngay phat hanh vi ngay nay
     * duoc ghi sau khi tinh ma bam; moi truong in ra phai co gia tri ngay tu luc phat hanh.
     */
    byte[] unicodePdf(Certificate certificate) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream(); PDDocument document = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            PDFont regular = loadFont(document, FONT_REGULAR);
            PDFont bold = loadFont(document, FONT_BOLD);
            float width = page.getMediaBox().getWidth();
            float height = page.getMediaBox().getHeight();
            String code = certificate.getCode() == null ? "" : certificate.getCode();
            PDImageXObject qr = LosslessFactory.createFromImage(document, qrImage(code));

            try (PDPageContentStream stream = new PDPageContentStream(document, page)) {
                stream.setStrokingColor(0.12f, 0.31f, 0.71f);
                stream.setLineWidth(2.5f);
                stream.addRect(32, 32, width - 64, height - 64);
                stream.stroke();
                stream.setLineWidth(0.8f);
                stream.addRect(42, 42, width - 84, height - 84);
                stream.stroke();

                float y = height - 110;
                stream.setNonStrokingColor(0.12f, 0.31f, 0.71f);
                centered(stream, bold, 11, "EDUCERTIFY · HỆ THỐNG XÁC THỰC CHỨNG CHỈ SỐ", width, y);
                y -= 64;
                stream.setNonStrokingColor(0.06f, 0.09f, 0.16f);
                centered(stream, bold, 32, "CHỨNG NHẬN", width, y);
                y -= 52;
                for (String line : wrap(bold, 18, printable(bold, certificate.getTitle()), width - 160, 3)) {
                    centered(stream, bold, 18, line, width, y);
                    y -= 26;
                }
                y -= 22;
                stream.setNonStrokingColor(0.28f, 0.33f, 0.41f);
                centered(stream, regular, 13, "Trân trọng cấp cho", width, y);
                y -= 40;
                stream.setNonStrokingColor(0.12f, 0.31f, 0.71f);
                for (String line : wrap(bold, 26, printable(bold, certificate.getRecipientName()), width - 160, 2)) {
                    centered(stream, bold, 26, line, width, y);
                    y -= 34;
                }

                float fieldX = 96;
                float fieldWidth = width - 2 * fieldX;
                stream.setStrokingColor(0.80f, 0.84f, 0.90f);
                stream.setLineWidth(0.8f);
                stream.moveTo(fieldX, 432);
                stream.lineTo(width - fieldX, 432);
                stream.stroke();

                String expires = certificate.getExpiresAt() == null
                        ? "Không thời hạn" : DATE.format(certificate.getExpiresAt());
                stream.setNonStrokingColor(0.06f, 0.09f, 0.16f);
                field(stream, regular, bold, fieldX, 396, fieldWidth, "Mã chứng chỉ: ", code);
                field(stream, regular, bold, fieldX, 370, fieldWidth, "Đơn vị cấp: ", certificate.getIssuerName());
                field(stream, regular, bold, fieldX, 344, fieldWidth, "Hiệu lực đến: ", expires);

                float qrSize = 112;
                float qrX = width - fieldX - qrSize;
                float qrY = 132;
                stream.drawImage(qr, qrX, qrY, qrSize, qrSize);
                stream.setNonStrokingColor(0.39f, 0.45f, 0.55f);
                float footerY = qrY + qrSize - 40;
                for (String line : wrap(regular, 9, FOOTER, qrX - 24 - fieldX, 4)) {
                    text(stream, regular, 9, line, fieldX, footerY);
                    footerY -= 13;
                }
            }
            setStableId(document, safe(code));
            document.save(out);
            return out.toByteArray();
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to generate certificate PDF", exception);
        }
    }

    private PDFont loadFont(PDDocument document, String resource) throws IOException {
        try (InputStream input = CertificateDocumentService.class.getResourceAsStream(resource)) {
            if (input == null) {
                throw new IOException("Missing font resource " + resource);
            }
            return PDType0Font.load(document, input);
        }
    }

    /** Chuan hoa chuoi (NFC, gop khoang trang, bo ky tu dieu khien); ky tu font khong co duoc thay bang "?". */
    static String printable(PDFont font, String value) {
        if (value == null) {
            return "";
        }
        String text = Normalizer.normalize(value, Normalizer.Form.NFC).replaceAll("\\s+", " ").trim();
        StringBuilder out = new StringBuilder();
        text.codePoints().forEach(codePoint -> {
            int type = Character.getType(codePoint);
            if (type == Character.CONTROL || type == Character.FORMAT) {
                return;
            }
            String character = new String(Character.toChars(codePoint));
            try {
                font.encode(character);
                out.append(character);
            } catch (IllegalArgumentException | IOException exception) {
                out.append('?');
            }
        });
        return out.toString();
    }

    /** Ngat dong theo do rong; qua so dong toi da thi cat va them dau "…". */
    static List<String> wrap(PDFont font, float size, String text, float maxWidth, int maxLines) throws IOException {
        List<String> lines = new ArrayList<>();
        StringBuilder line = new StringBuilder();
        for (String word : text.split(" ")) {
            String candidate = line.length() == 0 ? word : line + " " + word;
            if (line.length() == 0 || width(font, size, candidate) <= maxWidth) {
                line.setLength(0);
                line.append(candidate);
            } else {
                lines.add(line.toString());
                line.setLength(0);
                line.append(word);
            }
        }
        lines.add(line.toString());
        boolean cut = lines.size() > maxLines;
        List<String> kept = new ArrayList<>(lines.subList(0, Math.min(maxLines, lines.size())));
        for (int i = 0; i < kept.size(); i++) {
            boolean forceEllipsis = cut && i == kept.size() - 1;
            if (forceEllipsis || width(font, size, kept.get(i)) > maxWidth) {
                kept.set(i, ellipsize(font, size, kept.get(i), maxWidth));
            }
        }
        return kept;
    }

    /** Cat bot ky tu cuoi cho vua do rong roi them "…" (ca tu rat dai khong co dau cach). */
    private static String ellipsize(PDFont font, float size, String text, float maxWidth) throws IOException {
        String base = text;
        while (!base.isEmpty() && width(font, size, base + "…") > maxWidth) {
            base = base.substring(0, base.length() - 1);
        }
        return base.stripTrailing() + "…";
    }

    private static float width(PDFont font, float size, String text) throws IOException {
        return font.getStringWidth(text) / 1000 * size;
    }

    private static void text(PDPageContentStream stream, PDFont font, float size, String text, float x, float y)
            throws IOException {
        stream.beginText();
        stream.setFont(font, size);
        stream.newLineAtOffset(x, y);
        stream.showText(text);
        stream.endText();
    }

    private static void centered(PDPageContentStream stream, PDFont font, float size, String text,
                                 float pageWidth, float y) throws IOException {
        text(stream, font, size, text, (pageWidth - width(font, size, text)) / 2, y);
    }

    /** Mot dong "Nhan: gia tri", nhan chu thuong, gia tri chu dam, cat bot neu qua dai. */
    private static void field(PDPageContentStream stream, PDFont regular, PDFont bold, float x, float y,
                              float maxWidth, String label, String value) throws IOException {
        float labelWidth = width(regular, 12, label);
        String shown = wrap(bold, 12, printable(bold, value), maxWidth - labelWidth, 1).get(0);
        text(stream, regular, 12, label, x, y);
        text(stream, bold, 12, shown, x + labelWidth, y);
    }

    /** Mau PDF dau tien (font Helvetica, chi ky tu ASCII). Giu nguyen tung byte cho chung chi cu. */
    byte[] legacyPdf(Certificate certificate) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream(); PDDocument document = new PDDocument()) {
            document.addPage(new PDPage(PDRectangle.A4));
            try (PDPageContentStream stream = new PDPageContentStream(document, document.getPage(0))) {
                stream.beginText();
                stream.setFont(PDType1Font.HELVETICA_BOLD, 18);
                stream.newLineAtOffset(72, 720);
                stream.showText("EduCertify Certificate");
                stream.setFont(PDType1Font.HELVETICA, 12);
                stream.newLineAtOffset(0, -36);
                stream.showText("Code: " + safe(certificate.getCode()));
                stream.newLineAtOffset(0, -22);
                stream.showText("Title: " + safe(certificate.getTitle()));
                stream.newLineAtOffset(0, -22);
                stream.showText("Recipient: " + safe(certificate.getRecipientName()));
                stream.newLineAtOffset(0, -22);
                stream.showText("Issuer: " + safe(certificate.getIssuerName()));
                stream.endText();
            }
            setStableId(document, safe(certificate.getCode()));
            document.save(out);
            return out.toByteArray();
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to generate certificate PDF", exception);
        }
    }

    /**
     * Co dinh /ID theo ma chung chi: PDFBox mac dinh sinh /ID theo thoi gian hien tai,
     * khien moi lan tao PDF ra mot ma bam khac nhau va xac thuc luon that bai.
     */
    private static void setStableId(PDDocument document, String code) {
        UUID stableId = UUID.nameUUIDFromBytes(code.getBytes(StandardCharsets.UTF_8));
        byte[] idBytes = ByteBuffer.allocate(16)
                .putLong(stableId.getMostSignificantBits())
                .putLong(stableId.getLeastSignificantBits())
                .array();
        COSArray idArray = new COSArray();
        idArray.add(new COSString(idBytes));
        idArray.add(new COSString(idBytes));
        document.getDocument().getTrailer().setItem(COSName.ID, idArray);
    }

    public byte[] qr(String value) {
        try {
            BitMatrix matrix = new QRCodeWriter().encode(value, BarcodeFormat.QR_CODE, 320, 320);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", out);
            return out.toByteArray();
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to generate QR code", exception);
        }
    }

    private static BufferedImage qrImage(String value) {
        try {
            return MatrixToImageWriter.toBufferedImage(
                    new QRCodeWriter().encode(value.isEmpty() ? " " : value, BarcodeFormat.QR_CODE, 320, 320));
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to generate QR code", exception);
        }
    }

    private String safe(String value) {
        return value == null ? "" : value.replaceAll("[^\\x20-\\x7E]", "?");
    }
}
