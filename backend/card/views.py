from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from django.utils.timezone import now
from datetime import timedelta
from django.db.models import Sum, Max, Count
from django.db.models.functions import TruncDate

from .models import Card, Transaction, Goal, Subscription
from .serializers import CardSerializer, TransactionSerializer, GoalSerializer, SubscriptionSerializer


class CardView(APIView):
    permission_classes = [IsAuthenticated]

    # CREATE CARD
    def post(self, request):
        serializer = CardSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(user=request.user)
        return Response(serializer.data)

    # LIST USER CARDS or GET SINGLE CARD
    def get(self, request, id=None):
        if id:
            card = get_object_or_404(Card, id=id, user=request.user)
            serializer = CardSerializer(card)
            return Response(serializer.data)
        
        cards = Card.objects.filter(user=request.user)
        serializer = CardSerializer(cards, many=True)
        return Response(serializer.data)

    # UPDATE CARD (rename, limit, freeze)
    def put(self, request, id):
        card = get_object_or_404(Card, id=id, user=request.user)
        serializer = CardSerializer(card, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    # DELETE CARD
    def delete(self, request, id):
        card = get_object_or_404(Card, id=id, user=request.user)
        card.delete()
        return Response({"message": "Card deleted"})


class TransactionView(APIView):
    permission_classes = [IsAuthenticated]

    # LIST CARD TRANSACTIONS
    def get(self, request, card_id):
        card = get_object_or_404(Card, id=card_id, user=request.user)
        transactions = card.transactions.all().order_by('-created_at')
        
        # Pagination
        limit = int(request.query_params.get('limit', 15))
        offset = int(request.query_params.get('offset', 0))
        
        transactions = transactions[offset:offset+limit]
        
        serializer = TransactionSerializer(transactions, many=True)
        return Response(serializer.data)

    # CREATE TRANSACTION    
    def post(self, request, card_id):
        card = get_object_or_404(Card, id=card_id, user=request.user)
        
        # Check if card is frozen
        if card.is_frozen:
            return Response(
                {"error": "Card is frozen. Unfreeze it to make transactions."},
                status=400
            )
        
        serializer = TransactionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        transaction_type = serializer.validated_data['transaction_type']
        amount = serializer.validated_data['amount']
        
        # Check spending limit for spend transactions
        if transaction_type == 'spend':
            if card.spending_limit and amount > card.spending_limit:
                return Response(
                    {"error": f"Amount exceeds spending limit of ${card.spending_limit}"},
                    status=400
                )
            # Update balance (decrease)
            card.balance -= amount
        else:  # add
            # Update balance (increase)
            card.balance += amount
        
        # Handle Goal Assignment
        goal_id = request.data.get('goal_id')
        goal = None
        if goal_id:
            goal = get_object_or_404(Goal, id=goal_id, card=card)
            goal.current_amount += amount
            goal.save()

        card.save()
        serializer.save(user=request.user, card=card, goal=goal)
        
        return Response(serializer.data)

    # UPDATE TRANSACTION    
    def put(self, request, card_id, transaction_id):
        card = get_object_or_404(Card, id=card_id, user=request.user)
        transaction = get_object_or_404(card.transactions, id=transaction_id)
        serializer = TransactionSerializer(transaction, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
    # DELETE TRANSACTION    
    def delete(self, request, card_id, transaction_id):
        card = get_object_or_404(Card, id=card_id, user=request.user)
        transaction = get_object_or_404(card.transactions, id=transaction_id)
        transaction.delete()
        return Response({"message": "Transaction deleted"})


class AllTransactionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Fetch all transactions for the user (across all cards)
        transactions = Transaction.objects.filter(user=request.user).order_by('-created_at')
        
        # Pagination
        limit = int(request.query_params.get('limit', 15))
        offset = int(request.query_params.get('offset', 0))
        
        transactions = transactions[offset:offset+limit]
        
        serializer = TransactionSerializer(transactions, many=True)
        return Response(serializer.data)
    

class InsightsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        range_param = request.query_params.get("range", "month")
        days = 7 if range_param == "week" else 30
        start_date = now() - timedelta(days=days)

        qs = Transaction.objects.filter(
            user=request.user,
            transaction_type="spend",
            created_at__gte=start_date
        )

        total_spent = qs.aggregate(total=Sum("amount"))["total"] or 0
        highest_spend = qs.aggregate(max=Max("amount"))["max"] or 0
        avg_daily = round(total_spent / days, 2)

        top_categories = (
            qs.values("category")
              .annotate(total=Sum("amount"))
              .order_by("-total")[:3]
        )

        return Response({
            "total_spent": total_spent,
            "avg_daily": avg_daily,
            "highest_spend": highest_spend,
            "top_categories": list(top_categories),
        })


class CardInsightsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, card_id):
        # Verify card ownership
        card = get_object_or_404(Card, id=card_id, user=request.user)
        
        # Time ranges
        now_date = now()
        this_month_start = now_date.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        last_month_end = this_month_start - timedelta(days=1)
        last_month_start = last_month_end.replace(day=1)
        
        # This month's transactions
        this_month_txns = Transaction.objects.filter(
            card=card,
            transaction_type='spend',
            created_at__gte=this_month_start
        )
        
        # Last month's transactions
        last_month_txns = Transaction.objects.filter(
            card=card,
            transaction_type='spend',
            created_at__gte=last_month_start,
            created_at__lt=this_month_start
        )
        
        # Budget calculations
        this_month_spent = float(this_month_txns.aggregate(total=Sum('amount'))['total'] or 0)
        budget_limit = float(card.spending_limit) if card.spending_limit else 50000
        
        # Month comparison
        last_month_spent = float(last_month_txns.aggregate(total=Sum('amount'))['total'] or 0)
        trend = 0
        if last_month_spent > 0:
            trend = round(((this_month_spent - last_month_spent) / last_month_spent) * 100, 1)
        
        # Daily spending for current month (last 30 days for chart)
        thirty_days_ago = now_date - timedelta(days=30)
        daily_this = list(
            Transaction.objects.filter(
                card=card,
                transaction_type='spend',
                created_at__gte=thirty_days_ago
            )
            .annotate(day=TruncDate('created_at'))
            .values('day')
            .annotate(total=Sum('amount'))
            .order_by('day')
            .values_list('total', flat=True)
        )
        
        # Fill missing days with 0
        daily_spending = [float(x) for x in daily_this] if daily_this else []
        while len(daily_spending) < 7:
            daily_spending.insert(0, 0)
        
        # Last month daily (for comparison chart)
        daily_last = list(
            last_month_txns
            .annotate(day=TruncDate('created_at'))
            .values('day')
            .annotate(total=Sum('amount'))
            .order_by('day')
            .values_list('total', flat=True)
        )
        daily_last_spending = [float(x) for x in daily_last] if daily_last else []
        while len(daily_last_spending) < 7:
            daily_last_spending.insert(0, 0)
        
        # Category breakdown
        category_breakdown = list(
            this_month_txns
            .values('category')
            .annotate(
                total=Sum('amount'),
                count=Count('id')
            )
            .order_by('-total')
        )
        
        # Format categories with status
        categories = []
        for cat in category_breakdown:
            total = float(cat['total'])
            percentage = (total / budget_limit * 100) if budget_limit > 0 else 0
            
            # Determine status
            if percentage > 20:
                status = 'High'
                color = '#ef4444'  # danger
            elif percentage > 10:
                status = 'Warning'
                color = '#f59e0b'  # warning
            else:
                status = 'Safe'
                color = '#10b981'  # success
            
            # Map category to icon
            icon_map = {
                'Food': 'coffee',
                'Travel': 'map-pin',
                'Shopping': 'shopping-bag',
                'Bills': 'file-text',
                'Entertainment': 'music',
                'Health': 'heart',
                'General': 'layers',
                'Other': 'tag',
                'Transfer': 'repeat'
            }
            
            categories.append({
                'id': cat['category'],
                'name': cat['category'],
                'total': total,
                'count': cat['count'],
                'status': status,
                'color': color,
                'icon': icon_map.get(cat['category'], 'tag')
            })
        
        # Spending heatmap (last 7 days)
        heatmap = []
        for i in range(7):
            day_start = (now_date - timedelta(days=6-i)).replace(hour=0, minute=0, second=0, microsecond=0)
            day_end = day_start + timedelta(days=1)
            day_total = Transaction.objects.filter(
                card=card,
                transaction_type='spend',
                created_at__gte=day_start,
                created_at__lt=day_end
            ).aggregate(total=Sum('amount'))['total']
            heatmap.append(float(day_total) if day_total else 0)
        
        # --- SUBSCRIPTION DETECTION LOGIC REMOVED ---
        
        # Generate suggestions based on spending patterns
        suggestions = []
        if this_month_spent > budget_limit * 0.8:
            suggestions.append(f"budget_alert:You've used 80% of your budget limit.")
        if trend > 20:
            suggestions.append(f"trend_alert:Spending is {trend}% higher than last month.")
        
        # Chart labels (days of month)
        labels = ['1', '5', '10', '15', '20', '25', '30']
        
        active_subscriptions = SubscriptionSerializer(card.subscriptions.all(), many=True).data

        return Response({
            'id': str(card.id),
            'name': card.wallet_name,
            'type': card.card_type,
            'color': card.color,
            'theme': [card.color, '#334155'],  # Use card color for theme
            'budget': {
                'limit': budget_limit,
                'spent': this_month_spent
            },
            'comparison': {
                'lastMonth': last_month_spent,
                'thisMonth': this_month_spent,
                'trend': trend,
                'dailyThis': daily_spending[-7:],  # Last 7 days
                'dailyLast': daily_last_spending[-7:],
                'labels': labels
            },
            'heatmap': heatmap,
            'categories': categories,
            'subscriptions': active_subscriptions,
            'suggestions': suggestions if suggestions else ['Your spending is on track!']
        })


class GoalView(APIView):
    permission_classes = [IsAuthenticated]

    # LIST GOALS for a card
    def get(self, request, card_id):
        card = get_object_or_404(Card, id=card_id, user=request.user)
        goals = card.goals.all()
        serializer = GoalSerializer(goals, many=True)
        return Response(serializer.data)

    # CREATE GOAL for a card
    def post(self, request, card_id):
        card = get_object_or_404(Card, id=card_id, user=request.user)
        serializer = GoalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(card=card)
        return Response(serializer.data)


class SingleGoalView(APIView):
    permission_classes = [IsAuthenticated]

    # UPDATE GOAL
    def put(self, request, goal_id):
        # We don't need card_id for this as goal_id is unique, but we should verify ownership
        goal = get_object_or_404(Goal, id=goal_id, card__user=request.user)
        serializer = GoalSerializer(goal, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    # DELETE GOAL
    def delete(self, request, goal_id):
        goal = get_object_or_404(Goal, id=goal_id, card__user=request.user)
        goal.delete()
        return Response({"message": "Goal deleted"})


class SubscriptionView(APIView):
    permission_classes = [IsAuthenticated]

    # LIST subscriptions for a card
    def get(self, request, card_id):
        card = get_object_or_404(Card, id=card_id, user=request.user)
        subs = card.subscriptions.all()
        serializer = SubscriptionSerializer(subs, many=True)
        return Response(serializer.data)

    # CREATE subscription
    def post(self, request, card_id):
        card = get_object_or_404(Card, id=card_id, user=request.user)
        serializer = SubscriptionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(card=card)
        return Response(serializer.data)


class SingleSubscriptionView(APIView):
    permission_classes = [IsAuthenticated]

    # UPDATE
    def put(self, request, sub_id):
        sub = get_object_or_404(Subscription, id=sub_id, card__user=request.user)
        serializer = SubscriptionSerializer(sub, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    # DELETE
    def delete(self, request, sub_id):
        sub = get_object_or_404(Subscription, id=sub_id, card__user=request.user)
        sub.delete()
        return Response({"message": "Subscription deleted"})
