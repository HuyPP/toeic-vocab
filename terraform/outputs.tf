output "vpc_id" {
  value = aws_vpc.main.id
}

output "vpc_cidr" {
  value = aws_vpc.main.cidr_block
}

output "public_subnet_ids" {
  value = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  value = aws_subnet.private[*].id
}

output "database_subnet_ids" {
  value = aws_subnet.database[*].id
}

output "db_subnet_group_name" {
  value = aws_db_subnet_group.main.name
}

output "alb_security_group_id" {
  description = "Security Group ID cua ALB"
  value       = aws_security_group.alb.id
}

output "frontend_security_group_id" {
  description = "Security Group ID cua Frontend"
  value       = aws_security_group.frontend.id
}

output "backend_security_group_id" {
  description = "Security Group ID cua Backend"
  value       = aws_security_group.backend.id
}

output "database_security_group_id" {
  description = "Security Group ID cua Database"
  value       = aws_security_group.database.id
}

output "nat_gateway_ip" {
  description = "Public IP cua NAT Gateway"
  value       = aws_eip.nat.public_ip
}
