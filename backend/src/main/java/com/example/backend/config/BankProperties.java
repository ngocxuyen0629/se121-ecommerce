package com.example.backend.config;

import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Tài khoản ngân hàng nhận tiền của cửa hàng và khóa bí mật cho webhook ngân hàng (SePay/Casso/payOS...). Đặt qua biến môi trường.
@Getter
@Component
public class BankProperties {

    private final String bin;
    private final String accountNumber;
    private final String accountName;
    private final String bankName;
    private final String webhookSecret;

    public BankProperties(@Value("${payment.bank.bin:}") String bin,
            @Value("${payment.bank.account-number:}") String accountNumber,
            @Value("${payment.bank.account-name:}") String accountName,
            @Value("${payment.bank.name:}") String bankName,
            @Value("${payment.webhook-secret:}") String webhookSecret) {
        this.bin = bin.trim();
        this.accountNumber = accountNumber.trim();
        this.accountName = accountName.trim();
        this.bankName = bankName.trim();
        this.webhookSecret = webhookSecret.trim();
    }

    public boolean isConfigured() {
        return !bin.isEmpty() && !accountNumber.isEmpty() && !accountName.isEmpty();
    }

    public boolean isWebhookEnabled() {
        return !webhookSecret.isEmpty();
    }
}
