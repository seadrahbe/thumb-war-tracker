package io.github.jaronie.centroidServer.storage;

import org.springframework.stereotype.Component;

import jakarta.servlet.http.HttpSessionEvent;
import jakarta.servlet.http.HttpSessionListener;

/**
 * Deletes a session's files when the session ends: when it times out
 * ({@code server.servlet.session.timeout}) or is invalidated. Closing the
 * browser only drops the cookie, so for the server that is a timeout.
 *
 * <p>Spring Boot registers any HttpSessionListener bean with the servlet
 * container on its own.
 */
@Component
public class SessionCleanupListener implements HttpSessionListener {

    private final SessionStorage storage;

    public SessionCleanupListener(SessionStorage storage) {
        this.storage = storage;
    }

    @Override
    public void sessionDestroyed(HttpSessionEvent event) {
        Object id = event.getSession().getAttribute(SessionStorage.SPACE_KEY);
        if (id instanceof String spaceId) {
            storage.sessionEnded(spaceId);
        }
    }
}
