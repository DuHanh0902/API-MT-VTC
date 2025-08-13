const { payViaVtc365, getBalance, checkBoughtCard } = require('./vtcPayment');

payViaVtc365({
    customerID: "0862613022",
    productAmount: "10000",
}).then(result => {
    if(result.responseCode === 1) {
        console.log("Giao dịch thành công:", result);
    }else{
        console.error("Giao dịch thất bại:", result);
    }
}).catch(err => {
    console.error("Giao dịch thất bại:", err);
});

// getBalance().then(balance => {
//     console.log("Dữ liệu khi lấy số dư:", balance);
// }).catch(err => {
//     console.error("Lỗi khi lấy số dư:", err);
// });
// checkBoughtCard('1026133068').then(result => {
//     console.log("Kết quả kiểm tra thẻ đã mua:", result);
// }).catch(err => {
//     console.error("Lỗi khi kiểm tra thẻ đã mua:", err);
// });