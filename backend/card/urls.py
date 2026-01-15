from django.urls import path
from .views import CardView, TransactionView, AllTransactionsView, InsightsView, CardInsightsView, GoalView, SingleGoalView, SubscriptionView, SingleSubscriptionView

urlpatterns = [
    path('cards/', CardView.as_view(), name='card-list-create'),
    path('cards/<int:id>/', CardView.as_view(), name='card-detail'),
    path('cards/<int:card_id>/transactions/', TransactionView.as_view(), name='transaction-list-create'),
    path('cards/<int:card_id>/transactions/<int:transaction_id>/', TransactionView.as_view(), name='transaction-detail'),
    path('cards/<int:card_id>/insights/', CardInsightsView.as_view(), name='card-insights'),
    path('cards/<int:card_id>/goals/', GoalView.as_view(), name='goal-list-create'),
    path('goals/<int:goal_id>/', SingleGoalView.as_view(), name='goal-detail'),
    path('cards/<int:card_id>/subscriptions/', SubscriptionView.as_view(), name='subscription-list-create'),
    path('subscriptions/<int:sub_id>/', SingleSubscriptionView.as_view(), name='subscription-detail'),
    path('transactions/', AllTransactionsView.as_view(), name='all-transactions'),
    path("insights/", InsightsView.as_view()),
]