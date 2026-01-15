
# 支出 (Expense Tracker) - Backend

A robust Django REST API backend for the Expense Tracker application. This service manages user authentication, wallet/card management, detailed transaction logging, financial insights, and recurring subscription logic.

## 🛠 Tech Stack

- **Framework**: Django 6.0
- **API**: Django Rest Framework (DRF)
- **Database**: SQLite (Default)
- **Authentication**: JWT (SimpleJWT)
- **CORS**: `django-cors-headers`

## 📂 Project Structure

```
backend/
├── backend/            # Project settings & configuration
├── card/              # Core business logic (Cards, Transactions, Goals, Subs)
├── users/             # User management (Auth)
├── manage.py          # Django entry point
└── db.sqlite3         # Local database file
```

## 🚀 Setup Instructions

### 1. Prerequisites
- Python 3.10+
- pip (Python package manager)

### 2. Environment Setup

It is recommended to use a virtual environment.

```bash
# Create virtual environment
python -m venv .venv

# Activate virtual environment
# Windows:
.venv\Scripts\activate
# Mac/Linux:
source .venv/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

*(Note: If `requirements.txt` is missing, install the core packages manually: `django djangorestframework djangorestframework-simplejwt django-cors-headers`)*

### 4. Database Migrations

Apply the database schema:

```bash
python manage.py migrate
```

### 5. Run the Server

```bash
python manage.py runserver
```

The server will start at `http://127.0.0.1:8000/`.

## 🔐 Authentication Flow

The API uses **JSON Web Tokens (JWT)** for secure authentication.

1.  **Login**: User posts credentials to `/api/token/`.
2.  **Token Issue**: Server checks credentials and issues an `access` and `refresh` token.
3.  **Protected Requests**: Client includes `Authorization: Bearer <access_token>` in headers.
4.  **Token Refresh**: Client uses `/api/token/refresh/` to get a new access token when the old one expires.

## 📡 API Overview

### Main Entities

-   **Users**: Standard Django users.
-   **Cards**: Represent wallets or bank accounts (Debit, Credit, Cash, Savings).
-   **Transactions**: Records of income (`add`) or expenses (`spend`).
-   **Goals**: Savings targets linked to specific cards.
-   **Subscriptions**: Recurring auto-cut rules (Weekly, Monthly, Yearly).
-   **Notifications**: System alerts for budgets and due dates.

### Key Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| **POST** | `/api/token/` | Obtain JWT pair (Login) |
| **GET** | `/cards/` | List all user cards |
| **POST** | `/cards/` | Create a new wallet/card |
| **GET** | `/cards/{id}/transactions/` | Get transactions for a specific card |
| **POST** | `/cards/{id}/transactions/` | Create a transaction (Add/Spend) |
| **GET** | `/insights/` | Get spending analytics (Week/Month) |
| **POST** | `/cards/{id}/subscriptions/` | Create an auto-cut rule |
| **GET** | `/cards/{id}/goals/` | Get savings goals |

## 🗄 Database Models

### `Card`
-   `wallet_name`: Name of the account (e.g., "HDFC Bank").
-   `card_type`: Type (Debit, Credit, Cash, Savings).
-   `balance`: Current available funds.
-   `spending_limit`: Optional monthly cap.

### `Transaction`
-   `amount`: Value of transaction.
-   `type`: 'add' (income) or 'spend' (expense).
-   `category`: Tag (e.g., Food, Travel).

### `Subscription` (Auto-Cut Rules)
-   `interval`: Weekly/Monthly/Yearly.
-   `next_due_date`: When the next deduction happens.
-   `auto_deduct`: If true, system automatically deducts balance.

## 🐛 Error Handling

Errors are returned in standard JSON format:

```json
{
  "detail": "Authentication credentials were not provided."
}
```

-   **400 Bad Request**: Validation errors.
-   **401 Unauthorized**: Invalid or missing token.
-   **403 Forbidden**: Accessing data not owned by user.
-   **404 Not Found**: Resource does not exist.

## 🧪 Testing & Debugging

To test endpoints locally, you can use built-in Django tests or a tool like Postman / Insomnia.

```bash
# Run tests
python manage.py test
```

## 🌍 Production Notes

-   **DEBUG Mode**: Ensure `DEBUG = False` in production settings.
-   **Allowed Hosts**: Configure `ALLOWED_HOSTS` with your domain/IP.
-   **CORS**: Restrict `CORS_ALLOWED_ORIGINS` to your frontend domain.
-   **Database**: Consider switching from SQLite to PostgreSQL for better concurrency.
