from django.urls import path

from .views import health, plan, suggest

urlpatterns = [
    path("health/", health, name="health"),
    path("plan/", plan, name="plan"),
    path("suggest/", suggest, name="suggest"),
]
