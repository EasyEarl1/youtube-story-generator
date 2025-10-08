#!/bin/bash

echo "Installing dependencies..."
npm install

echo ""
echo "Starting YouTube Story Video Generator..."
echo ""
echo "The application will be available at:"
echo "- Main App: http://localhost:3004"
echo "- Test Page: http://localhost:3004/test.html"
echo "- Setup Guide: http://localhost:3004/setup.html"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

node server.js
