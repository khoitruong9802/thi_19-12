$ErrorActionPreference = 'Stop'

Push-Location $PSScriptRoot
try {
    npm run build
    if ($LASTEXITCODE -ne 0) {
        throw 'Build failed. GitHub Pages was not updated.'
    }

    $origin = git config --get remote.origin.url
    if (-not $origin) {
        throw "No GitHub remote named 'origin' was found. Create a GitHub repository, then run: git remote add origin <repository-url>"
    }

    & npx.cmd gh-pages -d dist -b gh-pages -m "Deploy GitHub Pages"
    if ($LASTEXITCODE -ne 0) {
        throw 'Deployment failed. Check that GitHub authentication and the origin remote are configured.'
    }

    Write-Host 'Deployment complete. In GitHub, set Pages to deploy from the gh-pages branch if this is the first deployment.' -ForegroundColor Green
}
finally {
    Pop-Location
}
