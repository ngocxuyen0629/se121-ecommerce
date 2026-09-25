# Agricultural E-commerce Backend

Backend service for the project **"Phát triển hệ thống bán hàng nông sản trực tuyến - tích hợp AI"**.

The system provides RESTful APIs for an online agricultural products marketplace, including user management, product management, shopping cart, orders, payments, inventory, product traceability, and AI-powered features.

---

## 1. Project Overview

The project aims to develop an online platform connecting agricultural producers/vendors with consumers.

The backend is responsible for:

- User authentication and authorization
- User and profile management
- Agricultural product management
- Product categories
- Shopping cart
- Orders and order processing
- Payment integration
- Inventory management
- Product traceability
- Reviews and ratings
- Voucher and promotion management
- Recommendation features
- AI chatbot integration
- Admin management and statistics

---

## 2. Technology Stack

### Backend

- Java 21
- Spring Boot
- Spring Web
- Spring Data JPA
- Spring Security
- JWT
- Maven

### Database

- MySQL

### AI

The system is planned to support:

- Product recommendation
- AI chatbot
- LLM API integration

### Development Tools

- Visual Studio Code
- Git
- GitHub
- Postman
- Figma

---

## 3. Project Architecture

The backend follows a layered architecture:

```text
Client / Frontend
        |
        | HTTP / REST API
        v
+----------------------+
|     Controller       |
+----------------------+
        |
        v
+----------------------+
|       Service        |
+----------------------+
        |
        v
+----------------------+
|     Repository       |
+----------------------+
        |
        v
+----------------------+
|       MySQL          |
+----------------------+