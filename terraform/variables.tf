variable "aws_region" {
  description = "region_AWS"
  type        = string
  default     = "ap-southeast-1"
}

variable "project_name" {
  description = "ten project, dung de dat ten rs"
  type        = string
  default     = "toeic-vocab"
}

variable "environment" {
  description = "moi truong deploy"
  type        = string
  default     = "dev"
}

variable "vpc_cidr" {
  description = "CIDR cho vpc"
  type        = string
  default     = "10.0.0.0/16"
}

variable "availability_zones" {
  description = "Danh sach cac AZ"
  type        = list(string)
  default     = ["ap-southeast-1a", "ap-southeast-1b"]
}

variable "public_subnet_cidrs" {
  description = "CIDR cho public subnet"
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "private_subnet_cidrs" {
  description = "CIDR cho private subnet"
  type        = list(string)
  default     = ["10.0.3.0/24", "10.0.4.0/24"]
}

variable "db_subnet_cidrs" {
  description = "CIDR cho DB subnet"
  type        = list(string)
  default     = ["10.0.5.0/24", "10.0.6.0/24"]
}
