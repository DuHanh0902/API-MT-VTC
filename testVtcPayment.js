require('dotenv').config();
const axios = require('axios');
const forge = require('node-forge');
const fs = require('fs');
const path = require('path');
const crypto = require("crypto");

// Load PrivateKey
const privateKeyPem = fs.readFileSync(path.join(__dirname, './private_test_key/merchant_privateKey.pem'), 'utf8');

const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);

// Get environment variables
const PARTNER_CODE = process.env.PARTNER_CODE;
const TRIPDESKEY = process.env.TRIPDESKEY;
const END_POINT = 'https://api.vtcpay.vn/share/Pay/';

// Mapping table for telco products
// Each telco has a categoryID and a mapping of product amounts to product IDs
const telcoProducts = {
  Viettel: {
    categoryID: '27',
    products: {
      '10000': '738',
      '20000': '2',
      '30000': '54',
      '50000': '27',
      '100000': '31',
      '200000': '121',
      '300000': '122',
      '500000': '752'
    }
  },
  Vinaphone: {
    categoryID: '57',
    products: {
      '10000': '25',
      '20000': '26',
      '30000': '40',
      '50000': '66',
      '100000': '124',
      '200000': '125',
      '300000': '126',
      '500000': '127'
    }
  },
  Mobifone: {
    categoryID: '58',
    products: {
      '10000': '128',
      '20000': '129',
      '30000': '130',
      '50000': '30',
      '100000': '41',
      '200000': '131',
      '300000': '132',
      '500000': '133'
    }
  }
};

// Definition for telco detection
// This is a simple mapping of telco prefixes to their names
const telcoPrefixes = [
  { name: 'Viettel', prefixes: ['086', '096', '097', '098', '032', '033', '034', '035', '036', '037', '038', '039'] },
  { name: 'Vinaphone', prefixes: ['088', '091', '094', '083', '084', '085', '081', '082'] },
  { name: 'Mobifone', prefixes: ['089', '090', '093', '070', '079', '077', '076', '078'] }
];

function detectTelco(phoneNumber) {
  const prefix = phoneNumber.substring(0, 3);
  return telcoPrefixes.find(telco => telco.prefixes.includes(prefix))?.name || null;
}

/**
 * Function to process payment via VTC365
 */
async function payViaVtc365({
  productAmount,
  customerID,
  data = '',
  otherInfo = ''
}) {
  const telco = detectTelco(customerID);

  if (!telco) {
    throw new Error('Cannot detect telco from customerID');
  }

  const productMap = telcoProducts[telco];
  const categoryID = productMap.categoryID;
  const productID = productMap.products[productAmount];

  const endPoint = 'https://alpha.vtcpay.vn/share/Pay/buy-card';

  if(categoryID === '27') {
    data = '1';
  }

  if (!productID) {
    throw new Error(`Cannot find ProductID for telco ${telco} with amount ${productAmount}`);
  }

  const partnerTransDate = getCurrentDateTime();
  const partnerTransID = "ORDER_" + Date.now();

  const dataSign = generateSignature('0912345331', partnerTransID, partnerTransDate, categoryID, productID, productAmount, customerID, data);

  const payload = {
    partnerCode: '0912345331',
    categoryID,
    productID,
    productAmount,
    customerID,
    partnerTransID,
    partnerTransDate,
    data,
    otherInfo,
    dataSign,
  };

  console.log('Payload:', JSON.stringify(payload, null, 2));

  try {
    const response = await axios.post(endPoint, payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const responseData = response.data;
    
    if (responseData.dataInfo) {
      if(categoryID === '27') {
        responseData.decryptDataInfo = tripleDESDecrypt(TRIPDESKEY, responseData.dataInfo);
        responseData.listCard = responseData.decryptDataInfo.ListCard ?? [];
      } else {
        responseData.decryptDataInfo = JSON.parse(Buffer.from(
          responseData.dataInfo,
          'base64',
        ).toString('utf8'));
      }
    }

    return responseData;

  } catch (error) {
    console.error('Error calling API:', error.response?.data || error.message);
    throw error;
  }
}

async function getBalance() {
  const partnerTransID = "BAL_" + Date.now();
  const partnerTransDate = getCurrentDateTime();

  const dataSign = generateSignature(PARTNER_CODE, partnerTransID, partnerTransDate);

  const payload = {
    partnerCode: PARTNER_CODE,
    partnerTransID,
    partnerTransDate,
    dataSign,
  };

  try {
    const response = await axios.post('https://api.vtcpay.vn/share/GetInfo/get-Balance', payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const { status, balance, description } = response.data;
    
    if (status === 1) {
      return balance;
    } else {
      throw new Error(`Không thể lấy số dư: ${description}`);
    }
  } catch (err) {
    console.error('Lỗi khi gọi API get-Balance:', err.response?.data || err.message);
    throw err;
  }
}

function generateSignature(partnerCode, partnerTransID, partnerTransDate, categoryID = '', productID = '', productAmount = '', customerID = '', data = '') {
  const signString = `${partnerCode}|${categoryID}|${productID}|${productAmount}|${customerID}|${partnerTransID}|${partnerTransDate}|${data}`;
  const md = forge.md.sha256.create();
  md.update(signString, 'utf8');
  const signature = forge.util.encode64(privateKey.sign(md));
  return signature;
}

function getCurrentDateTime() {
  const now = new Date();
  const pad = (n) => n.toString().padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function tripleDESDecrypt(key, data) {
    const md5Hash = crypto.createHash('md5').update(key, 'ascii').digest('hex');

    const tripleDesKey = Buffer.from(md5Hash.substring(0, 24), 'ascii');

    const decipher = crypto.createDecipheriv('des-ede3', tripleDesKey, null);
    decipher.setAutoPadding(true);

    const encryptedData = Buffer.from(data, 'base64');
    let decrypted = decipher.update(encryptedData, undefined, 'utf8');
    decrypted += decipher.final('utf8');
    
    return JSON.parse(decrypted);
}

async function checkBoughtCard({
  data,
  productAmount = '0',
  categoryID = '0',
  productID = '0',
  customerID = '',
  otherInfo = ''
}) {
  const endPoint = 'https://api.vtcpay.vn/share/GetInfo/get-carddata';

  const partnerTransDate = getCurrentDateTime();
  const partnerTransID = "CHECK_" + Date.now();

  const dataSign = generateSignature(PARTNER_CODE, partnerTransID, partnerTransDate, categoryID, productID, productAmount, customerID, data);

  const payload = {
    partnerCode: PARTNER_CODE,
    categoryID,
    productID,
    productAmount,
    customerID,
    partnerTransID,
    partnerTransDate,
    data,
    otherInfo,
    dataSign,
  };

  try {
    const response = await axios.post(endPoint, payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const responseData = response.data;
    
    if (responseData.dataInfo) {
      responseData.decryptDataInfo = tripleDESDecrypt(TRIPDESKEY, responseData.dataInfo);
    }
    return responseData;

  } catch (error) {
    console.error('Error calling API:', error.response?.data || error.message);
    throw error;
  }
}

module.exports = { payViaVtc365, getBalance, checkBoughtCard };