sudo apt update
sudo apt install curl unzip -y
sudo curl -L -o app.zip https://github.com/kodluyo/app/archive/refs/heads/master.zip
sudo unzip -oq app.zip -d /tmp/app_tmp
sudo cp -rf /tmp/app_tmp/*/* /app/
sudo rm -rf app.zip /tmp/app_tmp
sudo chmod +x /app/install/* /app/build /app/run
sudo find /app -type f -exec sed -i 's/\r$//' {} +


# sudo /app/install/php
# sudo /app/install/mariadb
# sudo /app/install/nodejs 24.11.1
# sudo /app/install/golang 1.20
# sudo /app/install/certbot
