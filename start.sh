#!/bin/bash

# Script to start Django REST API and React app
# React app runs on 127.0.0.1:3000
# Django runs on default 127.0.0.1:8000

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Function to cleanup on exit
cleanup() {
    echo -e "\n${YELLOW}Stopping servers...${NC}"
    kill $DJANGO_PID 2>/dev/null
    kill $REACT_PID 2>/dev/null
    
    # On Windows, also use taskkill to ensure processes are killed
    if [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" || -n "$WINDIR" ]]; then
        taskkill /im python /f >nul 2>&1
        taskkill /im node.exe /f >nul 2>&1
    fi
    
    exit 0
}

# Trap Ctrl+C and call cleanup
trap cleanup SIGINT SIGTERM

# Check if we're in the project root
if [ ! -d "vtb-django" ] || [ ! -d "vtb-react" ]; then
    echo -e "${RED}Error: Please run this script from the project root directory${NC}"
    exit 1
fi

echo -e "${GREEN}Starting Django REST API and React app...${NC}\n"

# Setup Django virtual environment
echo -e "${YELLOW}Setting up Django virtual environment...${NC}"
cd vtb-django

# Check if virtual environment exists (venv or .venv)
if [ ! -d "venv" ] && [ ! -d ".venv" ]; then
    echo -e "${YELLOW}Creating virtual environment...${NC}"
    python3 -m venv venv 2>/dev/null || python -m venv venv
    if [ $? -ne 0 ]; then
        echo -e "${RED}Error: Failed to create virtual environment${NC}"
        exit 1
    fi
fi

# Activate virtual environment
if [ -d "venv" ]; then
    source venv/bin/activate
    VENV_PATH="venv"
elif [ -d ".venv" ]; then
    source .venv/bin/activate
    VENV_PATH=".venv"
fi

# Check if requirements are installed
if ! python -c "import django" 2>/dev/null; then
    echo -e "${YELLOW}Installing Django dependencies...${NC}"
    pip install -r requirements.txt
    if [ $? -ne 0 ]; then
        echo -e "${RED}Error: Failed to install dependencies${NC}"
        exit 1
    fi
fi

cd ..

# Start Django server
echo -e "${YELLOW}Starting Django server...${NC}"
cd vtb-django

# Determine Python path from virtual environment
if [ -d "venv" ]; then
    PYTHON_CMD="venv/bin/python"
elif [ -d ".venv" ]; then
    PYTHON_CMD=".venv/bin/python"
else
    PYTHON_CMD="python"
fi

$PYTHON_CMD manage.py runserver > ../django.log 2>&1 &
DJANGO_PID=$!
cd ..

# Wait a moment for Django to start
sleep 2

# Check if Django started successfully
if ! kill -0 $DJANGO_PID 2>/dev/null; then
    echo -e "${RED}Error: Failed to start Django server${NC}"
    cat django.log
    exit 1
fi

echo -e "${GREEN}Django server started (PID: $DJANGO_PID)${NC}"
echo -e "${GREEN}Django API available at: http://127.0.0.1:8000${NC}\n"

# Start React app
echo -e "${YELLOW}Starting React app...${NC}"
cd vtb-react

# Check if node_modules exists, if not install dependencies
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Installing React dependencies...${NC}"
    npm install
fi

npm run dev > ../react.log 2>&1 &
REACT_PID=$!
cd ..

# Wait a moment for React to start
sleep 3

# Check if React started successfully
if ! kill -0 $REACT_PID 2>/dev/null; then
    echo -e "${RED}Error: Failed to start React app${NC}"
    cat react.log
    kill $DJANGO_PID 2>/dev/null
    exit 1
fi

echo -e "${GREEN}React app started (PID: $REACT_PID)${NC}"
echo -e "${GREEN}React app available at: http://127.0.0.1:3000${NC}\n"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Both servers are running!${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e "Django API: ${GREEN}http://127.0.0.1:8000${NC}"
echo -e "React App:  ${GREEN}http://127.0.0.1:3000${NC}"
echo -e "\n${YELLOW}Press Ctrl+C to stop both servers${NC}\n"

# Wait for both processes
wait $DJANGO_PID $REACT_PID

