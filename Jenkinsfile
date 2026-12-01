
pipeline {
    agent any

    options {
        timestamps()
    }

    stages {
        stage('Checkout DEV Source') {
            steps {
                checkout scm
                echo 'Source code checked out successfully!'
            }
        }
    }

    post {
        success {
            echo 'VcubeTech DEV checkout completed!'
        }
        failure {
            echo 'DEV checkout failed. Check console output.'
        }
    }
}
