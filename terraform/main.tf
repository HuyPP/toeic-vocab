terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
        source = "hashicorp/aws"
        version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

#vpc

resource "aws_vpc" "main" {
  cidr_block = var.vpc_cidr
  enable_dns_hostnames = true
  enable_dns_support = true

tags = {
    Name = "${var.project_name}-vpc-${var.environment}"
    environment = var.environment
    ManagedBy = "Terraform"
}
}

#igw

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags = {
    Name        = "${var.project_name}-igw-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}

# public subnet cho ALB + Next.js
resource "aws_subnet" "public" {
  count = length(var.public_subnet_cidrs)

  vpc_id = aws_vpc.main.id
  cidr_block = var.public_subnet_cidrs[count.index]
  availability_zone = var.availability_zones[count.index]
  map_public_ip_on_launch = true

    tags = {
    Name        = "${var.project_name}-public-subnet-${count.index + 1}-${var.environment}"
    Environment = var.environment
    Type        = "Public"
    ManagedBy   = "Terraform"
  }
}

resource "aws_subnet" "private" {
  count = length(var.private_subnet_cidrs)

  vpc_id = aws_vpc.main.id
  cidr_block = var.private_subnet_cidrs[count.index]
  availability_zone = var.availability_zones[count.index]
  tags = {
    Name        = "${var.project_name}-private-subnet-${count.index + 1}-${var.environment}"
    Environment = var.environment
    Type        = "Private"
    ManagedBy   = "Terraform"
  }
}
resource "aws_subnet" "database" {
  count = length(var.db_subnet_cidrs)
  vpc_id = aws_vpc.main.id
  cidr_block = var.db_subnet_cidrs[count.index]
  availability_zone = var.availability_zones[count.index]
 tags = {
    Name        = "${var.project_name}-db-subnet-${count.index + 1}-${var.environment}"
    Environment = var.environment
    Type        = "Database"
    ManagedBy   = "Terraform"
  }
}
#Nat

resource "aws_eip" "nat" {
  domain = "vpc"
    tags = {
    Name        = "${var.project_name}-nat-eip-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
  depends_on = [ aws_internet_gateway.main ]
}

resource "aws_nat_gateway" "main" {
  allocation_id = aws_eip.nat.id
  subnet_id = aws_subnet.public[0].id

    tags = {
    Name        = "${var.project_name}-nat-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
  depends_on = [ aws_internet_gateway.main ]
}

#Route table

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route  {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
    tags = {
    Name        = "${var.project_name}-public-rt-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}
resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.main.id
  }
    tags = {
    Name        = "${var.project_name}-private-rt-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}
resource "aws_route_table" "database" {
  vpc_id = aws_vpc.main.id
    tags = {
    Name        = "${var.project_name}-db-rt-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}
# gắn route table vào subnet
resource "aws_route_table_association" "public" {
  count = length(aws_subnet.public)
  subnet_id = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}
resource "aws_route_table_association" "private" {
  count = length(aws_subnet.private)
  subnet_id = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}
resource "aws_route_table_association" "database" {
  count = length(aws_subnet.database)
  subnet_id = aws_subnet.database[count.index].id
  route_table_id = aws_route_table.database.id
}

#Subnet group cho RDS

resource "aws_db_subnet_group" "main" {
  name       = "${var.project_name}-db-subnet-group-${var.environment}"
  subnet_ids = aws_subnet.database[*].id

   tags = {
    Name        = "${var.project_name}-db-subnet-group-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}

#SG

resource "aws_security_group" "alb" {
  name        = "${var.project_name}-alb-sg-${var.environment}"
  description = "Security group for Application Load Balancer"
  vpc_id = aws_vpc.main.id


  ingress  {
    from_port = 80
    to_port = 80
    protocol = "tcp"
    cidr_blocks = ["0.0.0.0/0"]

  }

  ingress  {
    from_port = 443
    to_port = 443
    protocol = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  egress  {
    from_port = 0
    to_port = 0
    protocol = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
    tags = {
    Name        = "${var.project_name}-alb-sg-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}
resource "aws_security_group" "frontend" {
  name        = "${var.project_name}-frontend-sg-${var.environment}"
  description = "Security group for Next.js frontend"
  vpc_id = aws_vpc.main.id

  ingress  {
    from_port = 3000
    to_port = 3000
    protocol = "tcp"
    security_groups = [aws_security_group.alb.id]
  }
  egress  {
    from_port = 0
    to_port = 0 
    protocol = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
    tags = {
    Name        = "${var.project_name}-frontend-sg-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}
resource "aws_security_group" "backend" {
  name        = "${var.project_name}-backend-sg-${var.environment}"
  description = "Security group for Express.js backend"
  vpc_id = aws_vpc.main.id

  ingress  {
    from_port = 4000
    to_port = 4000
    protocol = "tcp"
    security_groups = [aws_security_group.alb.id]
  }
  egress  {
    from_port = 0
    to_port = 0 
    protocol = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
   tags = {
    Name        = "${var.project_name}-backend-sg-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}

resource "aws_security_group" "database" {
    name        = "${var.project_name}-db-sg-${var.environment}"
  description = "Security group for PostgreSQL RDS"
  vpc_id = aws_vpc.main.id

  ingress  {
    from_port = 5432
    to_port = 5432
    protocol = "tcp"
    security_groups=[aws_security_group.backend.id]
  }
  egress  {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name        = "${var.project_name}-db-sg-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}