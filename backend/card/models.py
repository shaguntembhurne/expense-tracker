from django.db import models
from django.contrib.auth.models import User


class CardType(models.TextChoices):
    DEBIT = "debit", "Debit"
    CREDIT = "credit", "Credit"
    CASH = "cash", "Cash"
    SAVINGS = "savings", "Savings"


class Card(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="cards")

    wallet_name = models.CharField(max_length=100)
    color = models.CharField(max_length=7, default='#0f172a')

    card_type = models.CharField(
        max_length=20,
        choices=CardType.choices,
        default=CardType.DEBIT,
    )

    balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    spending_limit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True
    )

    is_frozen = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.wallet_name} ({self.user.username})"
    
class TransactionType(models.TextChoices):
    ADD = "add", "Add"
    SPEND = "spend", "Spend"


class Transaction(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    card = models.ForeignKey(Card, on_delete=models.CASCADE, related_name="transactions")

    transaction_type = models.CharField(
        max_length=10,
        choices=TransactionType.choices
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )
    category = models.CharField(max_length=100,default="General")
    description = models.CharField(max_length=255, blank=True)
    goal = models.ForeignKey('Goal', on_delete=models.SET_NULL, null=True, blank=True, related_name="transactions")


    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.transaction_type} - {self.amount}"


class Goal(models.Model):
    card = models.ForeignKey(Card, on_delete=models.CASCADE, related_name="goals")
    name = models.CharField(max_length=100)
    target_amount = models.DecimalField(max_digits=12, decimal_places=2)
    current_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.name} ({self.current_amount}/{self.target_amount})"


class Subscription(models.Model):
    INTERVAL_CHOICES = [
        ('weekly', 'Weekly'),
        ('monthly', 'Monthly'),
        ('yearly', 'Yearly'),
    ]

    card = models.ForeignKey(Card, on_delete=models.CASCADE, related_name="subscriptions")
    name = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    interval = models.CharField(max_length=10, choices=INTERVAL_CHOICES, default='monthly')
    next_due_date = models.DateField(null=True, blank=True)
    auto_deduct = models.BooleanField(default=False)
    icon = models.CharField(max_length=50, default='zap') # For UI icon mapping
    goal = models.ForeignKey(Goal, on_delete=models.SET_NULL, null=True, blank=True, related_name="subscriptions")

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} - {self.amount} ({self.interval})"


class Notification(models.Model):
    TYPE_CHOICES = [
        ('budget', 'Budget Alert'),
        ('subscription', 'Subscription Reminder'),
        ('system', 'System Message'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=200)
    body = models.TextField()
    type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='system')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} ({self.user.username})"
