// Import file này TRƯỚC helpers.js: import ES được hoist nên không thể set biến môi trường ngay trong file test
process.env.TEST_NO_KEY = '1';
