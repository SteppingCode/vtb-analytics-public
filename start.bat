@echo off
REM Script to start Django REST API and React app on Windows
REM React app runs on 127.0.0.1:3000
REM Django runs on default 127.0.0.1:8000

echo Starting Django REST API and React app...
echo.

REM Check if we're in the project root
if not exist "vtb-django" (
    echo Error: Please run this script from the project root directory
    pause
    exit /b 1
)
if not exist "vtb-react" (
    echo Error: Please run this script from the project root directory
    pause
    exit /b 1
)

REM Setup Django virtual environment
echo Setting up Django virtual environment...
cd vtb-django

REM Check if virtual environment exists (venv or .venv)
if not exist "venv" (
    if not exist ".venv" (
        echo Creating virtual environment...
        python -m venv venv
        if errorlevel 1 (
            echo Error: Failed to create virtual environment
            cd ..
            pause
            exit /b 1
        )
    )
)

REM Activate virtual environment and check dependencies
if exist "venv\Scripts\activate.bat" (
    call venv\Scripts\activate.bat
    set VENV_ACTIVATE=venv\Scripts\activate.bat
) else if exist ".venv\Scripts\activate.bat" (
    call .venv\Scripts\activate.bat
    set VENV_ACTIVATE=.venv\Scripts\activate.bat
)

REM Check if requirements are installed
python -c "import django" 2>nul
if errorlevel 1 (
    echo Installing Django dependencies...
    pip install -r requirements.txt
    if errorlevel 1 (
        echo Error: Failed to install dependencies
        cd ..
        pause
        exit /b 1
    )
)

cd ..

REM Start Django server
echo Starting Django server...
cd vtb-django
if exist "venv\Scripts\activate.bat" (
    start "Django Server" cmd /k "call venv\Scripts\activate.bat && python manage.py runserver"
) else if exist ".venv\Scripts\activate.bat" (
    start "Django Server" cmd /k "call .venv\Scripts\activate.bat && python manage.py runserver"
) else (
    start "Django Server" cmd /k "python manage.py runserver"
)
cd ..

REM Wait a moment for Django to start
timeout /t 2 /nobreak >nul

echo Django server started
echo Django API available at: http://127.0.0.1:8000
echo.

REM Start React app
echo Starting React app...
cd vtb-react

REM Check if node_modules exists, if not install dependencies
if not exist "node_modules" (
    echo Installing React dependencies...
    call npm install
)

start "React App" cmd /k "npm run dev"
cd ..

REM Wait a moment for React to start
timeout /t 3 /nobreak >nul

echo React app started
echo React app available at: http://127.0.0.1:3000
echo.
echo ========================================
echo Both servers are running!
echo ========================================
echo Django API: http://127.0.0.1:8000
echo React App:  http://127.0.0.1:3000
echo.
echo Close the command windows to stop the servers
echo.
echo Press any key to stop servers and exit...
pause >nul

REM Stop servers using taskkill
echo.
echo Stopping servers...
taskkill /im python /f >nul 2>&1
taskkill /im node.exe /f >nul 2>&1
echo Servers stopped.

