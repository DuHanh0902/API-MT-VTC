# 📲 VTC365 Payment Integration

This project provides integration with the **VTC365 API** to enable prepaid mobile top-up and account balance retrieval functionalities.

## 🔧 Features

- Recharge prepaid mobile phones via `payViaVtc365`
- Retrieve partner account balance using `getBalance`
- Uses RSA SHA256 digital signature for secure communication

---

## 🚀 Functions

### 1. `payViaVtc365(params)`

Initiates a top-up transaction for a mobile phone number.

#### Parameters:
```
{
  productAmount: string,    // e.g., "10000" (amount in VND)
  customerID: string,       // e.g., "0764549875" (phone number)
  data?: string,            // Optional - additional data
  otherInfo?: string        // Optional - extra metadata
}
```

#### Behavior:
- Detects telco from the phone number prefix
- Maps to CategoryID and ProductID from internal telco-product table
- Generates a SHA256 signature with RSA private key
- Sends POST request to: `https://api.vtcpay.vn/share/Pay/topup-mobile`
- Base64-decodes and parses `dataInfo` in response if present

#### Returns:
- A Promise that resolves with the API response
- `response.responseCode === 1` indicates a successful transaction

---

### 2. `getBalance()`

Retrieves current partner account balance from VTC365.

#### Behavior:
- Generates signed request with timestamp and transaction ID
- Sends POST request to: `https://api.vtcpay.vn/share/GetInfo/get-Balance`

#### Returns:
- A Promise resolving to the account balance (string)

---

## 🧪 Usage

Example in `test.js`:

```
const { payViaVtc365, getBalance } = require('./vtcPayment');

// Recharge example
payViaVtc365({
  customerID: "0764549875",
  productAmount: "10000"
}).then(result => {
  if (result.responseCode === 1) {
    console.log("Giao dịch thành công:", result);
  } else {
    console.error("Giao dịch thất bại:", result);
  }
}).catch(err => {
  console.error("Giao dịch thất bại:", err);
});

// Get balance
getBalance()
  .then(balance => {
    console.log("Dữ liệu khi lấy số dư:", balance);
  })
  .catch(err => {
    console.error("Lỗi khi lấy số dư:", err);
  });
```

---

## 🛠 Environment Setup

Your `.env` file should contain:

```
PARTNER_CODE=your_partner_code_given_by_VTC_here
```

Your RSA private key should be stored in:

```
./private_key/merchant_privateKey.pem
```

---

## 📦 Dependencies

- axios
- dotenv
- node-forge
- crypto (built-in)

---

## 📄 License

Internal use only – proprietary VTC365 partner implementation.