
pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
    }

    // Check GitHub for new commits every two minutes
    triggers {
        pollSCM('H/2 * * * *')
    }

    environment {
        DEV_SERVER = 'YOUR_DEV_SERVER_IP'
        DEV_USER = 'ec2-user'

        // Nginx document root on DEV server
        DEV_DEPLOY_DIR = '/var/www/html'

        // Node.js build output
        BUILD_DIR = 'dist'

        SSH_CREDENTIALS = 'dev-server-ssh'
    }

    stages {

        stage('Checkout DEV Source') {
            when {
                branch 'dev'
            }
            steps {
                echo "Checking out branch: ${env.BRANCH_NAME}"

                checkout scm

                sh '''
                    echo "Workspace: $(pwd)"
                    echo "Current branch:"
                    git branch --show-current

                    echo "Latest commit:"
                    git log -1 --oneline
                '''

                echo 'DEV source checkout completed!'
            }
        }

        stage('Install Dependencies') {
            when {
                branch 'dev'
            }
            steps {
                echo 'Installing Node.js dependencies...'

                sh '''
                    node --version
                    npm --version
                    npm ci
                '''

                echo 'Dependencies installed successfully!'
            }
        }

        stage('Build Application') {
            when {
                branch 'dev'
            }
            steps {
                echo 'Building Node.js application...'

                sh '''
                    npm run build
                '''

                echo 'Application build completed!'
            }
        }

        stage('Validate Build') {
            when {
                branch 'dev'
            }
            steps {
                sh '''
                    if [ ! -d "${BUILD_DIR}" ]; then
                        echo "ERROR: Build directory not found!"
                        exit 1
                    fi

                    echo "Generated build files:"
                    ls -lah ${BUILD_DIR}/
                '''

                echo 'Build validation successful!'
            }
        }

        stage('Copy to DEV Nginx Server') {
            when {
                branch 'dev'
            }
            steps {
                sshagent(credentials: ["${SSH_CREDENTIALS}"]) {

                    sh '''
                        echo "Creating deployment directory..."

                        ssh ${DEV_USER}@${DEV_SERVER} \
                            "mkdir -p ${DEV_DEPLOY_DIR}"

                        echo "Copying build files to DEV server..."

                        scp -r ${BUILD_DIR}/. \
                            ${DEV_USER}@${DEV_SERVER}:${DEV_DEPLOY_DIR}/
                    '''
                }

                echo 'Files copied to DEV Nginx server successfully!'
            }
        }
    }

    post {
        success {
            echo 'VcubeTech DEV deployment completed successfully!'
        }

        failure {
            echo 'DEV pipeline failed. Check Jenkins console output.'
        }

        always {
            echo "Workspace: ${env.WORKSPACE}"
            echo 'Pipeline execution completed.'
        }
    }
}
