from django.conf import settings
from django.urls import include, path, re_path
from django.views.static import serve

urlpatterns = [path("api/", include("routing.urls"))]

# Serve the built React app when present (Docker single-service deploy).
if settings.FRONTEND_DIST.exists():
    urlpatterns += [
        re_path(
            r"^(?P<path>(assets|images)/.*|favicon\.svg)$",
            serve,
            {"document_root": settings.FRONTEND_DIST},
        ),
        re_path(
            r"^(?!api/).*$",
            serve,
            {"document_root": settings.FRONTEND_DIST, "path": "index.html"},
        ),
    ]
