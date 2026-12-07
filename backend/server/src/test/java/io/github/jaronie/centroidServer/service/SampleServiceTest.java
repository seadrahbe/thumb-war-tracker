package io.github.jaronie.centroidServer.service;

import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.storage.ResolvedVideo;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SampleServiceTest {

    /** Already resolved, as the controller hands it over. */
    private static final ResolvedVideo NAME = new ResolvedVideo("clip.mp4",
            Path.of("/videos/clip.mp4"), Path.of("/thumbs/clip.mp4.jpg"),
            Path.of("/sessions/s/results/clip.mp4.csv"), "/api/results/clip.mp4.csv", "s", false);

    private static byte[] png(int width, int height, int rgb) throws Exception {
        BufferedImage img = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < height; y++)
            for (int x = 0; x < width; x++) img.setRGB(x, y, rgb);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    private SampleService serviceReturning(byte[] bytes) {
        ThumbnailService thumbnails = mock(ThumbnailService.class);
        when(thumbnails.thumbnailFor(NAME)).thenReturn(bytes);
        return new SampleService(thumbnails);
    }

    @Test
    void returnsUppercaseHexWithoutHash() throws Exception {
        assertEquals("FFA200", serviceReturning(png(10, 10, 0xFFA200)).colorAt(NAME, 3, 4));
    }

    @Test
    void padsLeadingZeros() throws Exception {
        assertEquals("00000A", serviceReturning(png(10, 10, 0x00000A)).colorAt(NAME, 0, 0));
    }

    @Test
    void lastPixelIsInBounds() throws Exception {
        assertEquals("112233", serviceReturning(png(10, 5, 0x112233)).colorAt(NAME, 9, 4));
    }

    @Test
    void outOfBoundsIsBadRequest() throws Exception {
        SampleService service = serviceReturning(png(10, 5, 0x112233));
        for (int[] p : new int[][] {{-1, 0}, {0, -1}, {10, 0}, {0, 5}}) {
            ApiException e = assertThrows(ApiException.class,
                    () -> service.colorAt(NAME, p[0], p[1]));
            assertEquals(HttpStatus.BAD_REQUEST, e.getStatus());
        }
    }

    @Test
    void undecodableBytesAreServerError() {
        ApiException e = assertThrows(ApiException.class,
                () -> serviceReturning(new byte[] {1, 2, 3}).colorAt(NAME, 0, 0));
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, e.getStatus());
    }

    @Test
    void thumbnailFailurePropagates() {
        ThumbnailService thumbnails = mock(ThumbnailService.class);
        when(thumbnails.thumbnailFor(NAME))
                .thenThrow(ApiException.serverError("Error generating thumbnail"));
        ApiException e = assertThrows(ApiException.class,
                () -> new SampleService(thumbnails).colorAt(NAME, 0, 0));
        assertEquals("Error generating thumbnail", e.getMessage());
    }
}