window.addEventListener('load', function () {
  if (typeof SwaggerUIBundle === 'undefined') {
    document.getElementById('swagger-ui').innerHTML =
      '<div style="padding:24px;font-family:Arial;color:#b42318">Không tải được Swagger UI từ CDN. Hãy kiểm tra kết nối Internet rồi tải lại trang.</div>';
    return;
  }
  window.ui = SwaggerUIBundle({
    url: '/openapi.json',
    dom_id: '#swagger-ui',
    deepLinking: true,
    persistAuthorization: false,
    displayRequestDuration: true,
    docExpansion: 'list',
    filter: true
  });
});
