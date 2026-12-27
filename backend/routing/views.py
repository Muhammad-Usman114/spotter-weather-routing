from datetime import datetime, timedelta, timezone

from rest_framework import serializers, status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .planner import plan_trip
from .services import UpstreamError, suggest_places


@api_view(["GET"])
def health(_request):
    return Response({"status": "ok", "service": "spotter-weather-routing"})


@api_view(["GET"])
def suggest(request):
    """GET /api/suggest/?q=Chic — city autocomplete suggestions.

    Always 200 with a (possibly empty) list: a suggestions failure must
    never break typing or submitting the form.
    """
    q = request.query_params.get("q", "")
    return Response({"suggestions": suggest_places(q)})


class PlanRequestSerializer(serializers.Serializer):
    origin = serializers.CharField(max_length=120)
    destination = serializers.CharField(max_length=120)
    departure = serializers.DateTimeField()
    load_weight_lb = serializers.FloatField(min_value=0, max_value=200_000)
    checkpoint_spacing_miles = serializers.ChoiceField(
        choices=[10, 25, 50], required=False, allow_null=True, default=None
    )

    def validate_departure(self, value: datetime) -> datetime:
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        now = datetime.now(timezone.utc)
        if value < now - timedelta(days=2):
            raise serializers.ValidationError(
                "Departure is in the past; weather forecasts need a current or future time."
            )
        if value > now + timedelta(days=14):
            raise serializers.ValidationError(
                "Departure is beyond the 14-day weather forecast horizon."
            )
        return value

    def validate(self, attrs):
        if attrs["origin"].strip().lower() == attrs["destination"].strip().lower():
            raise serializers.ValidationError("Origin and destination must be different places.")
        return attrs


@api_view(["POST"])
def plan(request):
    """POST /api/plan/ — routes, checkpoints, risk, recommendation, corridor.

    The corridor forecast (0-48h) is included in the same response so the
    heatmap slider never needs a second request.
    """
    serializer = PlanRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    try:
        result = plan_trip(
            origin_query=data["origin"],
            destination_query=data["destination"],
            departure=data["departure"],
            load_weight_lb=data["load_weight_lb"],
            spacing_override=data.get("checkpoint_spacing_miles"),
        )
    except UpstreamError as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
    return Response(result)
