const https = require('https');

exports.handler = async (event, context) => {
  // Permitir CORS
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
  };

  // Handle preflight
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    const data = JSON.parse(event.body);
    console.log('Dados recebidos:', {
      ...data,
      token: '***',
      secret: '***'
    });

    // Usar credenciais do ambiente Netlify
    const token = process.env.TREX_PAY_TOKEN || data.token;
    const secret = process.env.TREX_PAY_SECRET || data.secret;

    const payload = JSON.stringify({
      token: token,
      secret: secret,
      amount: data.amount,
      debtor_name: data.debtor_name,
      email: data.email,
      debtor_document_number: data.debtor_document_number,
      phone: data.phone,
      method_pay: 'pix'
    });

    console.log('Enviando para Trex Pay...');

    const result = await new Promise((resolve, reject) => {
      const options = {
        hostname: 'app.trexpay.com.br',
        port: 443,
        path: '/api/wallet/deposit/payment',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        }
      };

      const req = https.request(options, (res) => {
        let responseBody = '';

        res.on('data', chunk => {
          responseBody += chunk.toString();
        });

        res.on('end', () => {
          console.log('Resposta Trex Pay:', responseBody);
          try {
            const trexData = JSON.parse(responseBody);
            resolve({
              statusCode: res.statusCode,
              data: trexData
            });
          } catch (e) {
            reject(new Error('Erro ao parsear resposta: ' + responseBody));
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.write(payload);
      req.end();
    });

    if (result.statusCode === 200 || result.statusCode === 201) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          qrcode: result.data.qrcode,
          qr_code_image_url: result.data.qr_code_image_url,
          idTransaction: result.data.idTransaction
        })
      };
    } else {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          success: false,
          error: result.data.message || 'Erro ao gerar PIX',
          details: result.data
        })
      };
    }

  } catch (error) {
    console.error('Erro:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        error: error.message || 'Erro interno'
      })
    };
  }
};
