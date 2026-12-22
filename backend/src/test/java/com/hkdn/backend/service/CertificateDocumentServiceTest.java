package com.hkdn.backend.service;

import com.google.zxing.BinaryBitmap;
import com.google.zxing.client.j2se.BufferedImageLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import com.hkdn.backend.entity.Certificate;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Kiem thu tao PDF va ma QR chung chi. */
class CertificateDocumentServiceTest {

    private final CertificateDocumentService documents = new CertificateDocumentService();

    /**
     * Loi da gap: PDFBox sinh /ID theo thoi gian nen moi lan tao PDF ra mot ma bam khac,
     * lam xac thuc luon that bai. PDF cua cung mot chung chi phai giong het nhau.
     */
    @Test
    void pdfOfSameCertificateIsIdenticalEachTime() throws Exception {
        Certificate certificate = certificate("CERT-TEST-002");

        byte[] first = documents.pdf(certificate);
        Thread.sleep(1100);
        byte[] second = documents.pdf(certificate);

        assertArrayEquals(first, second);
        assertEquals(sha256(first), sha256(second));
    }

    @Test
    void pdfIsAValidPdfFile() {
        byte[] pdf = documents.pdf(certificate("CERT-TEST-002"));

        String header = new String(pdf, 0, 5, StandardCharsets.US_ASCII);
        assertEquals("%PDF-", header);
    }

    @Test
    void differentCertificatesProduceDifferentHashes() throws Exception {
        String hashA = sha256(documents.pdf(certificate("CERT-TEST-001")));
        String hashB = sha256(documents.pdf(certificate("CERT-TEST-002")));

        assertNotEquals(hashA, hashB);
    }

    @Test
    void qrCodeContainsCertificateCode() throws Exception {
        byte[] png = documents.qr("CERT-TEST-002");

        BufferedImage image = ImageIO.read(new ByteArrayInputStream(png));
        assertNotNull(image);
        String text = new QRCodeReader()
                .decode(new BinaryBitmap(new HybridBinarizer(new BufferedImageLuminanceSource(image))))
                .getText();

        assertEquals("CERT-TEST-002", text);
    }

    @Test
    void qrCodeIsPngImage() {
        byte[] png = documents.qr("CERT-TEST-002");

        assertTrue(png.length > 8);
        assertFalse(png.length == 0);
        assertEquals((byte) 0x89, png[0]);
        assertEquals('P', png[1]);
        assertEquals('N', png[2]);
        assertEquals('G', png[3]);
    }

    @Test
    void newCertificateKeepsVietnameseCharacters() throws Exception {
        Certificate certificate = certificate("CERT-VN-001");
        certificate.setTitle("Chứng chỉ Khai thác Thư viện số");
        certificate.setRecipientName("Mai Triệu Nhuần");
        certificate.setIssuerName("Trung tâm Thông tin – Thư viện UTH");
        certificate.setExpiresAt(Instant.parse("2027-12-31T10:00:00Z"));

        String text = text(documents.pdf(certificate));

        assertTrue(text.contains("CHỨNG NHẬN"), text);
        assertTrue(text.contains("Mai Triệu Nhuần"), text);
        assertTrue(text.contains("Chứng chỉ Khai thác Thư viện số"), text);
        assertTrue(text.contains("Trung tâm Thông tin – Thư viện UTH"), text);
        assertTrue(text.contains("31/12/2027"), text);
    }

    @Test
    void vietnamesePdfIsIdenticalEachTime() throws Exception {
        Certificate certificate = certificate("CERT-VN-002");
        certificate.setRecipientName("Nguyễn Hoài Nam");

        byte[] first = documents.pdf(certificate);
        Thread.sleep(1100);
        byte[] second = documents.pdf(certificate);

        assertArrayEquals(first, second);
    }

    /** Chung chi phat hanh truoc khi co mau tieng Viet: ma bam da luu phai van khop. */
    @Test
    void issuedLegacyCertificateKeepsOldLayout() throws Exception {
        Certificate certificate = certificate("CERT-TEST-002");
        byte[] legacy = documents.legacyPdf(certificate);
        certificate.setContentHash(sha256(legacy));

        byte[] pdf = documents.pdf(certificate);

        assertArrayEquals(legacy, pdf);
        assertEquals(certificate.getContentHash(), sha256(pdf));
    }

    @Test
    void newCertificateDoesNotUseLegacyLayout() throws Exception {
        Certificate certificate = certificate("CERT-TEST-009");

        assertNotEquals(sha256(documents.legacyPdf(certificate)), sha256(documents.pdf(certificate)));
    }

    @Test
    void certificateChangedAfterIssueNoLongerMatches() throws Exception {
        Certificate certificate = certificate("CERT-TEST-002");
        certificate.setContentHash(sha256(documents.legacyPdf(certificate)));

        certificate.setRecipientName("Nguoi khac");

        assertNotEquals(certificate.getContentHash(), sha256(documents.pdf(certificate)));
    }

    @Test
    void unsupportedCharactersAndLongValuesDoNotBreakPdf() throws Exception {
        Certificate certificate = certificate("CERT-VN-003");
        certificate.setTitle("Ký tự 中文 và điều khiển\u0007 cuối");
        certificate.setRecipientName(null);
        certificate.setIssuerName("A".repeat(300));

        String text = text(documents.pdf(certificate));

        assertTrue(text.contains("Ký tự ?? và điều khiển cuối"), text);
        assertTrue(text.contains("…"), text);
        assertFalse(text.contains("A".repeat(300)), text);
    }

    private static String text(byte[] pdf) throws Exception {
        try (PDDocument document = PDDocument.load(pdf)) {
            return new PDFTextStripper().getText(document);
        }
    }

    private static Certificate certificate(String code) {
        Certificate certificate = new Certificate();
        certificate.setCode(code);
        certificate.setTitle("Chung chi thu nghiem");
        certificate.setRecipientName("Mai Trieu Nhuan");
        certificate.setIssuerName("Trung tam Thong tin - Thu vien UTH");
        return certificate;
    }

    private static String sha256(byte[] data) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
    }
}
