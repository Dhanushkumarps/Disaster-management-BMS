Write-Host "Building React app for production..."
cd disaster-net
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "React app build failed."
    exit $LASTEXITCODE
}

Write-Host "Copying web assets to Android project..."
cd ..
$AndroidAssetsDir = "android-app\app\src\main\assets"
if (!(Test-Path -Path $AndroidAssetsDir)) {
    New-Item -ItemType Directory -Force -Path $AndroidAssetsDir
}

# Clear old assets
Remove-Item -Path "$AndroidAssetsDir\*" -Recurse -Force -ErrorAction SilentlyContinue

# Copy new distribution
Copy-Item -Path "disaster-net\dist\*" -Destination $AndroidAssetsDir -Recurse -Force

Write-Host "Build and copy complete."
Write-Host "You can now open the android-app directory in Android Studio."
