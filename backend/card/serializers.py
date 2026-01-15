from rest_framework import serializers
from rest_framework.serializers import ModelSerializer
from .models import Card, Transaction, Goal, Subscription, Notification


class CardSerializer(ModelSerializer):
    class Meta:
        model = Card
        fields = [
            "id",
            "wallet_name",
            "color",
            "card_type",
            "balance",
            "spending_limit",
            "is_frozen",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "balance",
            "created_at",
        ]


class TransactionSerializer(ModelSerializer):
    wallet_name = serializers.CharField(source='card.wallet_name', read_only=True)
    card_type = serializers.CharField(source='card.card_type', read_only=True)

    class Meta:
        model = Transaction
        fields = [
            "id",
            "transaction_type",
            "amount",
            "description",
            "created_at",
            "card_id",
            "wallet_name",
            "card_type",
            'category',
            'goal_id',
        ]
        read_only_fields = [
            "id",
            "created_at",
            "card_id",
            "wallet_name",
            "card_type",
        ]


class GoalSerializer(ModelSerializer):
    class Meta:
        model = Goal
        fields = [
            "id",
            "name",
            "target_amount",
            "current_amount",
            "created_at",
            "card_id" 
        ]
        read_only_fields = ["id", "created_at", "card_id"]


class SubscriptionSerializer(ModelSerializer):
    class Meta:
        model = Subscription
        fields = [
            "id",
            "name",
            "amount",
            "interval",
            "next_due_date",
            "auto_deduct",
            "icon",
            "card_id",
            "goal_id"
        ]
        read_only_fields = ["id", "card_id"]


class NotificationSerializer(ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            "id",
            "title",
            "body",
            "type",
            "is_read",
            "created_at"
        ]
        read_only_fields = ["id", "created_at"]
